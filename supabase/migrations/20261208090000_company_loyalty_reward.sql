-- V2 branch only. An additive company choice, with the granted reward copied into each event.
ALTER TABLE public.companies ADD COLUMN loyalty_reward_label text NOT NULL DEFAULT ''
 CHECK (char_length(loyalty_reward_label)<=160);
ALTER TABLE public.business_loyalty_events ADD COLUMN reward_label text
 CHECK (reward_label IS NULL OR char_length(reward_label)<=160);

CREATE FUNCTION public.business_loyalty_set_reward(p_company uuid,p_label text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_user uuid:=auth.uid(); v_label text:=btrim(p_label);
BEGIN
 IF v_user IS NULL OR v_label IS NULL OR char_length(v_label)>160 THEN RAISE EXCEPTION 'Récompense invalide'; END IF;
 IF NOT EXISTS (SELECT 1 FROM public.companies c WHERE c.id=p_company AND c.status='active' AND c.business_plan IN ('Pro','Premium'))
    OR NOT alizeon_private.company_public_active(p_company)
    OR NOT (EXISTS (SELECT 1 FROM public.studio_admins a WHERE a.user_id=v_user)
         OR EXISTS (SELECT 1 FROM public.company_members m WHERE m.company_id=p_company AND m.user_id=v_user AND m.role IN ('owner','manager')))
 THEN RAISE EXCEPTION 'Fidélité non autorisée'; END IF;
 UPDATE public.companies SET loyalty_reward_label=v_label WHERE id=p_company;
 RETURN v_label;
END $$;
REVOKE ALL ON FUNCTION public.business_loyalty_set_reward(uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.business_loyalty_set_reward(uuid,text) TO authenticated;

CREATE OR REPLACE FUNCTION public.business_loyalty_apply(p_company uuid,p_contact uuid,p_kind text)
RETURNS TABLE(stamps integer,rewards integer,event_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=''
AS $$
DECLARE v_user uuid; v_contact public.business_contacts%ROWTYPE; v_stamps integer; v_rewards integer; v_event uuid; v_reward text;
BEGIN
 v_user:=auth.uid();
 IF v_user IS NULL OR p_kind NOT IN ('stamp','reward') OR p_kind IS NULL THEN RAISE EXCEPTION 'Action non autorisée'; END IF;
 SELECT c.loyalty_reward_label INTO v_reward FROM public.companies c WHERE c.id=p_company AND c.status='active' AND c.business_plan IN ('Pro','Premium');
 IF NOT FOUND OR NOT alizeon_private.company_public_active(p_company)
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
  IF v_reward='' THEN RAISE EXCEPTION 'Définissez la récompense avant de l’utiliser'; END IF;
  v_stamps:=v_stamps-10; v_rewards:=v_rewards+1;
 END IF;
 UPDATE public.business_contacts SET details=jsonb_set(jsonb_set(v_contact.details,'{loyalty_stamps}',to_jsonb(v_stamps),true),'{loyalty_rewards}',to_jsonb(v_rewards),true) WHERE id=p_contact AND company_id=p_company;
 INSERT INTO public.business_loyalty_events(company_id,contact_id,actor_user_id,kind,stamps_after,rewards_after,reward_label)
 VALUES(p_company,p_contact,v_user,p_kind,v_stamps,v_rewards,CASE WHEN p_kind='reward' THEN v_reward ELSE NULL END) RETURNING id INTO v_event;
 RETURN QUERY SELECT v_stamps,v_rewards,v_event;
END $$;
