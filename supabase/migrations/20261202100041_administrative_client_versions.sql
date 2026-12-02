ALTER TABLE public.companies ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.company_members ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.company_members FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
ALTER TABLE public.studio_clients ADD COLUMN row_version bigint NOT NULL DEFAULT 0;
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.studio_clients FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
CREATE FUNCTION public.studio_save_client_checked(p_id uuid,p_name text,p_sector text,p_contact text,p_email text,p_status text,p_notes text,p_company_version bigint,p_client_version bigint)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE cv bigint; sv bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_admins WHERE user_id=(SELECT auth.uid())) THEN RAISE EXCEPTION 'Administrateur requis' USING ERRCODE='42501'; END IF;
 SELECT row_version INTO cv FROM public.companies WHERE id=p_id FOR UPDATE;
 IF NOT FOUND OR cv IS DISTINCT FROM p_company_version THEN RAISE EXCEPTION 'Fiche modifiée. Actualisez.'; END IF;
 SELECT row_version INTO sv FROM public.studio_clients WHERE company_id=p_id FOR UPDATE;
 IF NOT FOUND OR sv IS DISTINCT FROM p_client_version THEN RAISE EXCEPTION 'Fiche modifiée. Actualisez.'; END IF;
 RETURN public.studio_save_client(p_id,p_name,p_sector,p_contact,p_email,p_status,p_notes);
END $fn$;
CREATE FUNCTION public.studio_set_test_billing_mode_checked(p_company uuid,p_enabled boolean,p_company_version bigint)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE cv bigint;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.studio_admins WHERE user_id=(SELECT auth.uid())) THEN RAISE EXCEPTION 'Administrateur requis' USING ERRCODE='42501'; END IF;
 SELECT row_version INTO cv FROM public.companies WHERE id=p_company FOR UPDATE;
 IF NOT FOUND OR cv IS DISTINCT FROM p_company_version THEN RAISE EXCEPTION 'Entreprise modifiée. Actualisez.'; END IF;
 PERFORM public.studio_set_test_billing_mode(p_company,p_enabled);
END $fn$;
REVOKE ALL ON FUNCTION public.studio_save_client_checked(uuid,text,text,text,text,text,text,bigint,bigint),public.studio_set_test_billing_mode_checked(uuid,boolean,bigint) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.studio_save_client_checked(uuid,text,text,text,text,text,text,bigint,bigint),public.studio_set_test_billing_mode_checked(uuid,boolean,bigint) TO authenticated;
