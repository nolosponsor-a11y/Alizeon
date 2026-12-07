-- Additive, isolated V2 migration. Never apply to production before backup and approval.
CREATE TABLE public.business_loyalty_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 company_id uuid NOT NULL,
 contact_id uuid NOT NULL,
 actor_user_id uuid NOT NULL,
 kind text NOT NULL CHECK (kind IN ('stamp','reward')),
 stamps_after integer NOT NULL CHECK (stamps_after BETWEEN 0 AND 1000),
 rewards_after integer NOT NULL CHECK (rewards_after BETWEEN 0 AND 1000),
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (contact_id,company_id) REFERENCES public.business_contacts(id,company_id)
);
CREATE INDEX business_loyalty_events_company_contact_idx ON public.business_loyalty_events(company_id,contact_id,created_at DESC,id DESC);
ALTER TABLE public.business_loyalty_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_loyalty_events FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.business_loyalty_events TO authenticated;
CREATE POLICY loyalty_history_read ON public.business_loyalty_events FOR SELECT TO authenticated
USING (
 EXISTS (SELECT 1 FROM public.studio_admins a WHERE a.user_id=(SELECT auth.uid()))
 OR (alizeon_private.company_public_active(company_id)
     AND EXISTS (SELECT 1 FROM public.companies c WHERE c.id=company_id AND c.business_plan IN ('Pro','Premium'))
     AND EXISTS (SELECT 1 FROM public.company_members m WHERE m.company_id=business_loyalty_events.company_id AND m.user_id=(SELECT auth.uid())))
);

-- The sector detail column was added after the original column-level UPDATE grant.
-- Permit ordinary edits while the trigger below reserves the loyalty counters for the RPC.
GRANT UPDATE (details) ON public.business_contacts TO authenticated;
CREATE FUNCTION alizeon_private.loyalty_counter_guard() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF (NEW.details ? 'loyalty_stamps' OR NEW.details ? 'loyalty_rewards')
     AND CURRENT_USER <> pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid='public.business_contacts'::regclass))
  THEN RAISE EXCEPTION 'Utilisez le suivi de fidélité'; END IF;
  RETURN NEW;
 END IF;
 IF (OLD.details->'loyalty_stamps' IS DISTINCT FROM NEW.details->'loyalty_stamps'
     OR OLD.details->'loyalty_rewards' IS DISTINCT FROM NEW.details->'loyalty_rewards')
    AND CURRENT_USER <> pg_get_userbyid((SELECT relowner FROM pg_class WHERE oid='public.business_contacts'::regclass))
 THEN RAISE EXCEPTION 'Utilisez le suivi de fidélité'; END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION alizeon_private.loyalty_counter_guard() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER loyalty_counter_guard BEFORE INSERT OR UPDATE OF details ON public.business_contacts FOR EACH ROW EXECUTE FUNCTION alizeon_private.loyalty_counter_guard();

CREATE FUNCTION public.business_loyalty_apply(p_company uuid,p_contact uuid,p_kind text)
RETURNS TABLE(stamps integer,rewards integer,event_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_user uuid; v_contact public.business_contacts%ROWTYPE; v_stamps integer; v_rewards integer; v_event uuid;
BEGIN
 v_user:=auth.uid();
 IF v_user IS NULL OR p_kind NOT IN ('stamp','reward') OR p_kind IS NULL THEN RAISE EXCEPTION 'Action non autorisée'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.companies c WHERE c.id=p_company AND c.business_plan IN ('Pro','Premium'))
    OR NOT alizeon_private.company_public_active(p_company)
    OR NOT (EXISTS (SELECT 1 FROM public.studio_admins a WHERE a.user_id=v_user)
         OR EXISTS (SELECT 1 FROM public.company_members m WHERE m.company_id=p_company AND m.user_id=v_user AND m.role IN ('owner','manager')))
 THEN RAISE EXCEPTION 'Fidélité non autorisée'; END IF;
 SELECT * INTO v_contact FROM public.business_contacts WHERE id=p_contact AND company_id=p_company FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Client introuvable'; END IF;
 IF (v_contact.details ? 'loyalty_stamps' AND jsonb_typeof(v_contact.details->'loyalty_stamps') IS DISTINCT FROM 'number')
    OR (v_contact.details ? 'loyalty_rewards' AND jsonb_typeof(v_contact.details->'loyalty_rewards') IS DISTINCT FROM 'number')
 THEN RAISE EXCEPTION 'Solde de fidélité invalide'; END IF;
 BEGIN
  v_stamps:=COALESCE((v_contact.details->>'loyalty_stamps')::integer,0);
  v_rewards:=COALESCE((v_contact.details->>'loyalty_rewards')::integer,0);
 EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range THEN RAISE EXCEPTION 'Solde de fidélité invalide'; END;
 IF v_stamps NOT BETWEEN 0 AND 1000 OR v_rewards NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'Solde de fidélité invalide'; END IF;
 IF p_kind='stamp' THEN
  IF v_stamps>=1000 THEN RAISE EXCEPTION 'Limite de tampons atteinte'; END IF;
  v_stamps:=v_stamps+1;
 ELSE
  IF v_stamps<10 OR v_rewards>=1000 THEN RAISE EXCEPTION 'Récompense indisponible'; END IF;
  v_stamps:=v_stamps-10; v_rewards:=v_rewards+1;
 END IF;
 UPDATE public.business_contacts SET details=jsonb_set(jsonb_set(v_contact.details,'{loyalty_stamps}',to_jsonb(v_stamps),true),'{loyalty_rewards}',to_jsonb(v_rewards),true) WHERE id=p_contact AND company_id=p_company;
 INSERT INTO public.business_loyalty_events(company_id,contact_id,actor_user_id,kind,stamps_after,rewards_after)
 VALUES(p_company,p_contact,v_user,p_kind,v_stamps,v_rewards) RETURNING id INTO v_event;
 RETURN QUERY SELECT v_stamps,v_rewards,v_event;
END $$;
REVOKE ALL ON FUNCTION public.business_loyalty_apply(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_loyalty_apply(uuid,uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.studio_export_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare payload jsonb;
begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select jsonb_build_object('format','alizeon-data-export-v4','exported_at',now(),'tables',jsonb_build_object('companies',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.companies x),'company_members',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.company_members x),'studio_admins',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_admins x),'studio_settings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_settings x),'studio_prospects',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_prospects x),'studio_clients',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_clients x),'studio_sites',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_sites x),'studio_subscriptions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_subscriptions x),'studio_finance',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_finance x),'studio_planning',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_planning x),'studio_support',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_support x),'studio_documents',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_documents x),'business_catalog',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_catalog x),'business_contacts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_contacts x),'business_ledger',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_ledger x),'business_public_sites',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_public_sites x),'business_requests',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_requests x),'business_resources',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_resources x),'business_site_change_requests',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_change_requests x),'business_site_settings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_settings x),'business_site_revisions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_revisions x),'business_loyalty_events',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_loyalty_events x),'business_custom_records',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_custom_records x),'business_tasks',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_tasks x),'alizeon_audit_log',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.alizeon_audit_log x)), 'limitations','Exclut comptes Auth, secrets, données Stripe, marqueurs de lecture. Export cohérent SQL, non destiné à une restauration directe en production.') into payload;
 if octet_length(payload::text)>25000000 then raise exception 'Export trop volumineux : effectuer une sauvegarde administrateur de la base.';end if;
 return payload;
end $function$
;
