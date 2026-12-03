-- Staging only. Additive declarative modules, no arbitrary code or SQL imports.
CREATE FUNCTION alizeon_private.custom_module_for(p_config jsonb,p_key text)
RETURNS jsonb LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path='' AS $fn$
 SELECT m FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_config->'modules')='array' THEN p_config->'modules' ELSE '[]'::jsonb END) m WHERE m->>'key'=p_key LIMIT 1
$fn$;
CREATE FUNCTION alizeon_private.valid_custom_modules(p_config jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' AS $fn$
DECLARE m jsonb; f jsonb; opt jsonb; seen text[]; fields text[]; choices text[]; k text;
BEGIN
 IF p_config IS NULL OR NOT p_config ? 'modules' THEN RETURN true; END IF;
 IF jsonb_typeof(p_config->'modules') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 IF jsonb_array_length(p_config->'modules')>5 THEN RETURN false; END IF;
 seen:='{}';
 FOR m IN SELECT value FROM jsonb_array_elements(p_config->'modules') LOOP
  k:=m->>'key';
  IF jsonb_typeof(m) IS DISTINCT FROM 'object' OR k IS NULL OR k !~ '^[a-z][a-z0-9_]{0,39}$' OR k IN ('constructor','prototype') OR k=ANY(seen) OR jsonb_typeof(m->'title') IS DISTINCT FROM 'string' OR length(btrim(m->>'title')) NOT BETWEEN 1 AND 80 OR jsonb_typeof(m->'fields') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
  IF jsonb_array_length(m->'fields') NOT BETWEEN 1 AND 12 THEN RETURN false; END IF;
  seen:=array_append(seen,k); fields:='{}';
  FOR f IN SELECT value FROM jsonb_array_elements(m->'fields') LOOP
   k:=f->>'key';
   IF jsonb_typeof(f) IS DISTINCT FROM 'object' OR k IS NULL OR k !~ '^[a-z][a-z0-9_]{0,39}$' OR k IN ('constructor','prototype') OR k=ANY(fields) OR jsonb_typeof(f->'label') IS DISTINCT FROM 'string' OR length(btrim(f->>'label')) NOT BETWEEN 1 AND 80 OR COALESCE(f->>'type','') NOT IN ('text','number','date','choice') OR (f ? 'required' AND jsonb_typeof(f->'required') IS DISTINCT FROM 'boolean') THEN RETURN false; END IF;
   fields:=array_append(fields,k);
   IF f->>'type'='choice' THEN
    IF jsonb_typeof(f->'options') IS DISTINCT FROM 'array' THEN RETURN false; END IF;
    IF jsonb_array_length(f->'options') NOT BETWEEN 1 AND 15 THEN RETURN false; END IF;
    choices:='{}';
    FOR opt IN SELECT value FROM jsonb_array_elements(f->'options') LOOP
     k:=opt #>> '{}';
     IF jsonb_typeof(opt) IS DISTINCT FROM 'string' OR length(btrim(k)) NOT BETWEEN 1 AND 60 OR k=ANY(choices) THEN RETURN false; END IF;
     choices:=array_append(choices,k);
    END LOOP;
   ELSIF f ? 'options' THEN RETURN false;
   END IF;
  END LOOP;
 END LOOP;
 RETURN true;
END $fn$;
REVOKE ALL ON FUNCTION alizeon_private.custom_module_for(jsonb,text),alizeon_private.valid_custom_modules(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION alizeon_private.custom_module_for(jsonb,text),alizeon_private.valid_custom_modules(jsonb) TO authenticated,service_role;
ALTER TABLE public.companies ADD CONSTRAINT business_custom_modules_valid CHECK (alizeon_private.valid_custom_modules(business_config)),
 ADD CONSTRAINT business_previous_modules_valid CHECK (alizeon_private.valid_custom_modules(business_config_previous));
CREATE TABLE public.business_custom_records(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 company_id uuid NOT NULL REFERENCES public.companies(id) ON DELETE RESTRICT,
 module_key text NOT NULL CHECK(module_key ~ '^[a-z][a-z0-9_]{0,39}$'),
 data jsonb NOT NULL CHECK(jsonb_typeof(data)='object' AND octet_length(data::text)<=16000),
 archived boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 row_version bigint NOT NULL DEFAULT 0
);
ALTER TABLE public.business_custom_records ENABLE ROW LEVEL SECURITY;
CREATE INDEX business_custom_records_scope_idx ON public.business_custom_records(company_id,module_key,created_at DESC,id);
REVOKE ALL ON public.business_custom_records FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.business_custom_records TO authenticated;
GRANT INSERT(company_id,module_key,data,archived) ON public.business_custom_records TO authenticated;
GRANT UPDATE(data,archived) ON public.business_custom_records TO authenticated;
CREATE POLICY custom_records_read ON public.business_custom_records FOR SELECT TO authenticated USING (
 EXISTS(SELECT 1 FROM public.studio_admins a WHERE a.user_id=(SELECT auth.uid()))
 OR EXISTS(SELECT 1 FROM public.companies c JOIN public.company_members m ON m.company_id=c.id
 WHERE c.id=business_custom_records.company_id AND c.status='active' AND c.business_plan='Premium' AND m.user_id=(SELECT auth.uid())
 AND alizeon_private.company_public_active(c.id)
 AND alizeon_private.custom_module_for(c.business_config,business_custom_records.module_key) IS NOT NULL)
);
CREATE POLICY custom_records_insert ON public.business_custom_records FOR INSERT TO authenticated WITH CHECK (
 EXISTS(SELECT 1 FROM public.companies c WHERE c.id=business_custom_records.company_id AND c.status='active' AND c.business_plan='Premium'
 AND alizeon_private.custom_module_for(c.business_config,business_custom_records.module_key) IS NOT NULL
 AND (EXISTS(SELECT 1 FROM public.studio_admins a WHERE a.user_id=(SELECT auth.uid()))
 OR (alizeon_private.company_public_active(c.id) AND EXISTS(SELECT 1 FROM public.company_members m WHERE m.company_id=c.id AND m.user_id=(SELECT auth.uid()) AND m.role IN ('owner','manager')))))
);
CREATE POLICY custom_records_update ON public.business_custom_records FOR UPDATE TO authenticated USING (
 EXISTS(SELECT 1 FROM public.companies c WHERE c.id=business_custom_records.company_id AND c.status='active' AND c.business_plan='Premium'
 AND alizeon_private.custom_module_for(c.business_config,business_custom_records.module_key) IS NOT NULL
 AND (EXISTS(SELECT 1 FROM public.studio_admins a WHERE a.user_id=(SELECT auth.uid()))
 OR (alizeon_private.company_public_active(c.id) AND EXISTS(SELECT 1 FROM public.company_members m WHERE m.company_id=c.id AND m.user_id=(SELECT auth.uid()) AND m.role IN ('owner','manager')))))
) WITH CHECK (
 EXISTS(SELECT 1 FROM public.companies c WHERE c.id=business_custom_records.company_id AND c.status='active' AND c.business_plan='Premium'
 AND alizeon_private.custom_module_for(c.business_config,business_custom_records.module_key) IS NOT NULL
 AND (EXISTS(SELECT 1 FROM public.studio_admins a WHERE a.user_id=(SELECT auth.uid()))
 OR (alizeon_private.company_public_active(c.id) AND EXISTS(SELECT 1 FROM public.company_members m WHERE m.company_id=c.id AND m.user_id=(SELECT auth.uid()) AND m.role IN ('owner','manager')))))
);
CREATE FUNCTION alizeon_private.validate_custom_record()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE definition jsonb; f jsonb; k text; v jsonb; known text[]:='{}'; s text; num numeric;
BEGIN
 SELECT alizeon_private.custom_module_for(c.business_config,NEW.module_key) INTO definition FROM public.companies c WHERE c.id=NEW.company_id AND c.status='active' AND c.business_plan='Premium';
 IF definition IS NULL THEN RAISE EXCEPTION 'Extension indisponible'; END IF;
 IF jsonb_typeof(NEW.data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Fiche invalide'; END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(definition->'fields') LOOP
  k:=f->>'key';v:=NEW.data->k;known:=array_append(known,k);
  IF v IS NULL OR v='null'::jsonb OR v='""'::jsonb THEN
   IF COALESCE((f->>'required')::boolean,false) THEN RAISE EXCEPTION 'Champ obligatoire : %',k; END IF; CONTINUE;
  END IF;
  IF f->>'type'='text' THEN
   IF jsonb_typeof(v) IS DISTINCT FROM 'string' OR length(v #>> '{}')>500 THEN RAISE EXCEPTION 'Texte invalide : %',k; END IF;
  ELSIF f->>'type'='number' THEN
   IF jsonb_typeof(v) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Nombre invalide : %',k; END IF;
   num:=(v #>> '{}')::numeric;
   IF abs(num)>100000000 OR trunc(num,2)<>num THEN RAISE EXCEPTION 'Nombre hors limites : %',k; END IF;
  ELSIF f->>'type'='date' THEN
   s:=v #>> '{}';
   IF jsonb_typeof(v) IS DISTINCT FROM 'string' OR s !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'Date invalide : %',k; END IF;
   IF to_char(s::date,'YYYY-MM-DD')<>s THEN RAISE EXCEPTION 'Date invalide : %',k; END IF;
  ELSIF f->>'type'='choice' THEN
   IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(f->'options') o WHERE o=v) THEN RAISE EXCEPTION 'Choix invalide : %',k; END IF;
  ELSE RAISE EXCEPTION 'Type de champ invalide';
  END IF;
 END LOOP;
 -- Old fields must survive a definition change. Never allow extra fields on creation.
 FOR k IN SELECT jsonb_object_keys(NEW.data) LOOP
  IF NOT k=ANY(known) THEN
   IF TG_OP='INSERT' THEN RAISE EXCEPTION 'Champ inconnu : %',k; END IF;
   IF NEW.data->k IS DISTINCT FROM OLD.data->k THEN RAISE EXCEPTION 'Champ historique modifié : %',k; END IF;
  END IF;
 END LOOP;
 IF TG_OP='UPDATE' THEN
  FOR k IN SELECT jsonb_object_keys(OLD.data) LOOP
   IF NOT k=ANY(known) AND NOT NEW.data ? k THEN RAISE EXCEPTION 'Champ historique supprimé : %',k; END IF;
  END LOOP;
 END IF;
 RETURN NEW;
END $fn$;
REVOKE ALL ON FUNCTION alizeon_private.validate_custom_record() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_custom_record BEFORE INSERT OR UPDATE ON public.business_custom_records FOR EACH ROW EXECUTE FUNCTION alizeon_private.validate_custom_record();
CREATE TRIGGER alizeon_bump_row_version BEFORE UPDATE ON public.business_custom_records FOR EACH ROW EXECUTE FUNCTION alizeon_private.bump_row_version();
CREATE OR REPLACE FUNCTION public.studio_export_snapshot()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare payload jsonb;
begin
 if not exists(select 1 from public.studio_admins where user_id=(select auth.uid())) then raise exception 'Administrateur requis' using errcode='42501';end if;
 select jsonb_build_object('format','alizeon-data-export-v3','exported_at',now(),'tables',jsonb_build_object('companies',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.companies x),'company_members',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.company_members x),'studio_admins',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_admins x),'studio_settings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_settings x),'studio_prospects',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_prospects x),'studio_clients',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_clients x),'studio_sites',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_sites x),'studio_subscriptions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_subscriptions x),'studio_finance',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_finance x),'studio_planning',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_planning x),'studio_support',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_support x),'studio_documents',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.studio_documents x),'business_catalog',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_catalog x),'business_contacts',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_contacts x),'business_ledger',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_ledger x),'business_public_sites',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_public_sites x),'business_requests',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_requests x),'business_resources',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_resources x),'business_site_change_requests',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_change_requests x),'business_site_settings',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_settings x),'business_site_revisions',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_site_revisions x),'business_custom_records',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_custom_records x),'business_tasks',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.business_tasks x),'alizeon_audit_log',(select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from public.alizeon_audit_log x)), 'limitations','Exclut comptes Auth, secrets, données Stripe, marqueurs de lecture. Export cohérent SQL, non destiné à une restauration directe en production.') into payload;
 if octet_length(payload::text)>25000000 then raise exception 'Export trop volumineux : effectuer une sauvegarde administrateur de la base.';end if;
 return payload;
end $function$
;
