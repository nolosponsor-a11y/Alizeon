-- Append-only corrections and revocable, read-only customer cards. No contact data is public.
ALTER TABLE public.business_loyalty_events ALTER COLUMN created_at SET DEFAULT clock_timestamp();
ALTER TABLE public.business_loyalty_events DROP CONSTRAINT business_loyalty_events_kind_check;
ALTER TABLE public.business_loyalty_events ADD CONSTRAINT business_loyalty_events_kind_check CHECK(kind IN ('stamp','reward','correction'));
ALTER TABLE public.business_loyalty_events ADD COLUMN reverses_event_id uuid UNIQUE REFERENCES public.business_loyalty_events(id);
ALTER TABLE public.business_loyalty_events ADD COLUMN correction_reason text CHECK(char_length(correction_reason) BETWEEN 3 AND 300);

CREATE FUNCTION alizeon_private.loyalty_writer(p_company uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT auth.uid() IS NOT NULL AND alizeon_private.company_public_active(p_company)
 AND EXISTS(SELECT 1 FROM public.companies WHERE id=p_company AND status='active' AND business_plan IN ('Pro','Premium'))
 AND (EXISTS(SELECT 1 FROM public.studio_admins WHERE user_id=auth.uid()) OR EXISTS(SELECT 1 FROM public.company_members WHERE company_id=p_company AND user_id=auth.uid() AND role IN ('owner','manager')))
$$;
REVOKE ALL ON FUNCTION alizeon_private.loyalty_writer(uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.business_loyalty_correct(p_company uuid,p_contact uuid,p_event uuid,p_reason text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c public.business_contacts%ROWTYPE; e public.business_loyalty_events%ROWTYPE; s integer; r integer;
BEGIN
 IF NOT alizeon_private.loyalty_writer(p_company) THEN RAISE EXCEPTION 'Action non autorisée'; END IF;
 IF p_reason IS NULL OR char_length(btrim(p_reason)) NOT BETWEEN 3 AND 300 THEN RAISE EXCEPTION 'Indiquez le motif de correction'; END IF;
 SELECT * INTO c FROM public.business_contacts WHERE id=p_contact AND company_id=p_company FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Client introuvable'; END IF;
 SELECT * INTO e FROM public.business_loyalty_events WHERE company_id=p_company AND contact_id=p_contact ORDER BY created_at DESC,id DESC LIMIT 1;
 IF NOT FOUND OR e.id<>p_event OR e.kind NOT IN ('stamp','reward') OR EXISTS(SELECT 1 FROM public.business_loyalty_events WHERE reverses_event_id=p_event)
 THEN RAISE EXCEPTION 'Seule la dernière opération peut être annulée. Actualisez.'; END IF;
 s:=COALESCE((c.details->>'loyalty_stamps')::integer,0); r:=COALESCE((c.details->>'loyalty_rewards')::integer,0);
 IF s<>e.stamps_after OR r<>e.rewards_after THEN RAISE EXCEPTION 'Solde modifié. Actualisez.'; END IF;
 IF e.kind='stamp' THEN s:=s-1; ELSE s:=s+10;r:=r-1; END IF;
 IF s NOT BETWEEN 0 AND 1000 OR r NOT BETWEEN 0 AND 1000 THEN RAISE EXCEPTION 'Correction impossible'; END IF;
 UPDATE public.business_contacts SET details=jsonb_set(jsonb_set(c.details,'{loyalty_stamps}',to_jsonb(s),true),'{loyalty_rewards}',to_jsonb(r),true) WHERE id=p_contact AND company_id=p_company;
 INSERT INTO public.business_loyalty_events(company_id,contact_id,actor_user_id,kind,stamps_after,rewards_after,reverses_event_id,correction_reason)
 VALUES(p_company,p_contact,auth.uid(),'correction',s,r,e.id,btrim(p_reason));
END $$;
REVOKE ALL ON FUNCTION public.business_loyalty_correct(uuid,uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_loyalty_correct(uuid,uuid,uuid,text) TO authenticated;

CREATE TABLE alizeon_private.loyalty_card_links(
 company_id uuid NOT NULL,contact_id uuid PRIMARY KEY,token_hash bytea NOT NULL UNIQUE,
 expires_at timestamptz NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(contact_id,company_id) REFERENCES public.business_contacts(id,company_id) ON DELETE CASCADE
);
ALTER TABLE alizeon_private.loyalty_card_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON alizeon_private.loyalty_card_links FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.business_loyalty_card_link(p_company uuid,p_contact uuid,p_revoke boolean DEFAULT false)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE token text;
BEGIN
 IF NOT alizeon_private.loyalty_writer(p_company) THEN RAISE EXCEPTION 'Action non autorisée'; END IF;
 PERFORM 1 FROM public.business_contacts WHERE id=p_contact AND company_id=p_company FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Client introuvable'; END IF;
 IF p_revoke THEN DELETE FROM alizeon_private.loyalty_card_links WHERE contact_id=p_contact AND company_id=p_company;RETURN NULL;END IF;
 -- Two UUIDv4 values provide 244 random bits without requiring an extension.
 token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 INSERT INTO alizeon_private.loyalty_card_links(company_id,contact_id,token_hash,expires_at)
 VALUES(p_company,p_contact,sha256(convert_to(token,'UTF8')),now()+interval '1 year')
 ON CONFLICT(contact_id) DO UPDATE SET token_hash=excluded.token_hash,expires_at=excluded.expires_at,created_at=now();
 RETURN token;
END $$;
REVOKE ALL ON FUNCTION public.business_loyalty_card_link(uuid,uuid,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_loyalty_card_link(uuid,uuid,boolean) TO authenticated;

CREATE FUNCTION public.business_loyalty_card_read(p_token text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE card jsonb;
BEGIN
 IF p_token IS NULL OR p_token !~ '^[a-f0-9]{64}$' THEN RETURN NULL;END IF;
 SELECT jsonb_build_object('company',s.title,'slug',s.slug,'stamps',COALESCE((b.details->>'loyalty_stamps')::integer,0),'rewards',COALESCE((b.details->>'loyalty_rewards')::integer,0),'reward',c.loyalty_reward_label,'expires_at',l.expires_at)
 INTO card FROM alizeon_private.loyalty_card_links l
 JOIN public.business_contacts b ON b.id=l.contact_id AND b.company_id=l.company_id
 JOIN public.companies c ON c.id=l.company_id
 JOIN public.business_public_sites s ON s.company_id=c.id AND s.published
 WHERE l.token_hash=sha256(convert_to(p_token,'UTF8')) AND l.expires_at>now()
 AND c.status='active' AND c.business_plan IN ('Pro','Premium') AND alizeon_private.company_public_active(c.id);
 RETURN card;
END $$;
REVOKE ALL ON FUNCTION public.business_loyalty_card_read(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_loyalty_card_read(text) TO anon,authenticated;
