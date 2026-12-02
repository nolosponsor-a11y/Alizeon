ALTER TABLE public.business_site_settings ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_site_settings FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_public_sites ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_public_sites FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.business_site_change_requests ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_site_change_requests FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
CREATE FUNCTION public.studio_publish_managed_site_checked(p_company uuid,p_company_version bigint,p_draft_version bigint,p_public_version bigint)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE cv bigint; dv bigint; pv bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_admins WHERE user_id=(SELECT auth.uid())) THEN RAISE EXCEPTION 'Administrateur requis' USING ERRCODE='42501'; END IF;
 SELECT row_version INTO cv FROM public.companies WHERE id=p_company FOR UPDATE;
 IF NOT FOUND OR cv IS DISTINCT FROM p_company_version THEN RAISE EXCEPTION 'Entreprise modifiée. Actualisez.'; END IF;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=p_company FOR UPDATE;
 IF NOT FOUND OR dv IS DISTINCT FROM p_draft_version THEN RAISE EXCEPTION 'Brouillon modifié. Actualisez.'; END IF;
 SELECT row_version INTO pv FROM public.business_public_sites WHERE company_id=p_company FOR UPDATE;
 IF pv IS DISTINCT FROM p_public_version THEN RAISE EXCEPTION 'Publication modifiée. Actualisez.'; END IF;
 PERFORM public.studio_publish_managed_site(p_company);
END $fn$;
CREATE FUNCTION public.studio_restore_site_draft_checked(p_company uuid,p_revision uuid,p_draft_version bigint)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE dv bigint; v jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_admins WHERE user_id=(SELECT auth.uid())) THEN RAISE EXCEPTION 'Administrateur requis' USING ERRCODE='42501'; END IF;
 PERFORM 1 FROM public.companies WHERE id=p_company FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Entreprise inaccessible'; END IF;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=p_company FOR UPDATE;
 IF dv IS DISTINCT FROM p_draft_version THEN RAISE EXCEPTION 'Brouillon modifié. Actualisez.'; END IF;
 IF FOUND THEN PERFORM public.studio_restore_site_draft(p_company,p_revision);
 ELSE
  SELECT snapshot INTO v FROM public.business_site_revisions WHERE company_id=p_company AND id=p_revision;
  IF NOT FOUND THEN RAISE EXCEPTION 'Version introuvable'; END IF;
  INSERT INTO public.business_site_settings(company_id,headline,description,configuration)
  VALUES(p_company,v->>'headline',coalesce(v->>'description',''),jsonb_build_object('logo_image','','hero_image','')||(v-array['headline','description']));
 END IF;
END $fn$;
REVOKE ALL ON FUNCTION public.studio_publish_managed_site_checked(uuid,bigint,bigint,bigint),public.studio_restore_site_draft_checked(uuid,uuid,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_publish_managed_site_checked(uuid,bigint,bigint,bigint),public.studio_restore_site_draft_checked(uuid,uuid,bigint) TO authenticated;
