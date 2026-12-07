CREATE FUNCTION alizeon_private.check_custom_value(f jsonb, v jsonb)
RETURNS void LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path='' AS $$
DECLARE k text:=f->>'key'; s text; num numeric;
BEGIN
  IF v IS NULL OR v='null'::jsonb OR v='""'::jsonb THEN
   IF COALESCE((f->>'required')::boolean,false) THEN RAISE EXCEPTION 'Champ obligatoire : %',k; END IF; RETURN;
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
END $$;
REVOKE ALL ON FUNCTION alizeon_private.check_custom_value(jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION alizeon_private.check_custom_value(jsonb,jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION alizeon_private.validate_custom_record()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $fn$
DECLARE definition jsonb; f jsonb; k text; v jsonb; known text[]:='{}';
BEGIN
 SELECT alizeon_private.custom_module_for(c.business_config,NEW.module_key) INTO definition FROM public.companies c WHERE c.id=NEW.company_id AND c.status='active' AND c.business_plan='Premium';
 IF definition IS NULL THEN RAISE EXCEPTION 'Extension indisponible'; END IF;
 IF jsonb_typeof(NEW.data) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Fiche invalide'; END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(definition->'fields') LOOP
  k:=f->>'key';v:=NEW.data->k;known:=array_append(known,k);
  PERFORM alizeon_private.check_custom_value(f,v);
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
-- Type provenance survives removal of a module and is included in the company snapshot.
CREATE FUNCTION alizeon_private.module_field_types(config jsonb)
RETURNS jsonb LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path = '' AS $$
 SELECT coalesce(jsonb_object_agg((m->>'key') || '.' || (f->>'key'), f->'type'), '{}')
 FROM jsonb_array_elements(config->'modules') m
 CROSS JOIN LATERAL jsonb_array_elements(m->'fields') f
$$;
REVOKE ALL ON FUNCTION alizeon_private.module_field_types(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION alizeon_private.module_field_types(jsonb) TO authenticated, service_role;
ALTER TABLE public.companies ADD COLUMN business_field_types jsonb NOT NULL DEFAULT '{}';
-- Validate legacy rows against the active fields before recording their types.
-- Retired values with no known definition remain opaque until explicitly migrated.
DO $preflight$
BEGIN
 PERFORM alizeon_private.check_custom_value(f, r.data->(f->>'key'))
 FROM public.business_custom_records r
 JOIN public.companies c ON c.id=r.company_id
 CROSS JOIN LATERAL jsonb_array_elements(alizeon_private.custom_module_for(c.business_config,r.module_key)->'fields') f;
 IF EXISTS (
  SELECT 1 FROM public.business_custom_records r JOIN public.companies c ON c.id=r.company_id
  CROSS JOIN LATERAL jsonb_each(r.data) value
  WHERE value.value NOT IN ('null'::jsonb,'""'::jsonb)
   AND alizeon_private.module_field_types(c.business_config_previous)->>(r.module_key||'.'||value.key)
     <> alizeon_private.module_field_types(c.business_config)->>(r.module_key||'.'||value.key)
 ) THEN RAISE EXCEPTION 'Types historiques contradictoires. Vérifiez les données avant la migration.'; END IF;
END $preflight$;
UPDATE public.companies
 SET business_field_types = alizeon_private.module_field_types(business_config_previous)
                         || alizeon_private.module_field_types(business_config)
 WHERE business_config ? 'modules' OR business_config_previous ? 'modules';

-- A write/write conflict also protects transactions using a fixed MVCC snapshot.
-- Only this trigger can touch the mutex; it has no access path for a client to call.
CREATE TABLE alizeon_private.module_write_mutex (
 company_id uuid PRIMARY KEY REFERENCES public.companies(id) ON DELETE CASCADE
);
REVOKE ALL ON alizeon_private.module_write_mutex FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION alizeon_private.serialize_module_write()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE cid uuid;
BEGIN
 IF TG_TABLE_NAME = 'companies' THEN cid := NEW.id; ELSE cid := NEW.company_id; END IF;
 INSERT INTO alizeon_private.module_write_mutex AS mutex(company_id) VALUES (cid)
 ON CONFLICT (company_id) DO UPDATE SET company_id = excluded.company_id;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION alizeon_private.serialize_module_write() FROM PUBLIC, anon, authenticated, service_role;
CREATE TRIGGER lock_custom_schema BEFORE UPDATE OF business_config ON public.companies
 FOR EACH ROW WHEN ((OLD.business_config->'modules') IS DISTINCT FROM (NEW.business_config->'modules'))
 EXECUTE FUNCTION alizeon_private.serialize_module_write();
CREATE TRIGGER lock_custom_record BEFORE INSERT OR UPDATE ON public.business_custom_records
 FOR EACH ROW EXECUTE FUNCTION alizeon_private.serialize_module_write();

CREATE FUNCTION alizeon_private.check_module_evolution()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
 module jsonb; field jsonb; prior_module jsonb; prior_field jsonb;
 module_key text; field_key text; prior_type text; required_now boolean;
BEGIN
 IF TG_OP = 'INSERT' THEN
  NEW.business_field_types := alizeon_private.module_field_types(NEW.business_config);
  RETURN NEW;
 END IF;
 NEW.business_field_types := OLD.business_field_types;
 IF OLD.business_config->'modules' IS NOT DISTINCT FROM NEW.business_config->'modules' THEN RETURN NEW; END IF;
 IF NOT alizeon_private.valid_custom_modules(NEW.business_config) THEN
  RAISE EXCEPTION 'Définition de module invalide';
 END IF;
 FOR module IN SELECT value FROM jsonb_array_elements(NEW.business_config->'modules') LOOP
  module_key := module->>'key';
  prior_module := alizeon_private.custom_module_for(OLD.business_config, module_key);
  FOR field IN SELECT value FROM jsonb_array_elements(module->'fields') LOOP
   field_key := field->>'key';
   SELECT f INTO prior_field FROM jsonb_array_elements(prior_module->'fields') f WHERE f->>'key'=field_key;
   required_now := coalesce((field->>'required')::boolean,false);
   IF prior_field IS NOT NULL THEN
    IF prior_field->>'type' <> field->>'type'
       OR (required_now AND NOT coalesce((prior_field->>'required')::boolean,false))
       OR (field->>'type'='choice' AND NOT ((field->'options') @> (prior_field->'options'))) THEN
     RAISE EXCEPTION 'Modification incompatible du champ « % ». Une migration des données est nécessaire.', field->>'label';
    END IF;
   ELSE
    prior_type := OLD.business_field_types->>(module_key || '.' || field_key);
    PERFORM alizeon_private.check_custom_value(field,r.data->field_key)
    FROM public.business_custom_records r WHERE r.company_id=NEW.id AND r.module_key=module->>'key';
    IF EXISTS (
     SELECT 1 FROM public.business_custom_records r
     WHERE r.company_id=NEW.id AND r.module_key=module->>'key' AND prior_type IS DISTINCT FROM (field->>'type')
      AND r.data ? field_key AND r.data->field_key NOT IN ('null'::jsonb,'""'::jsonb)
    ) THEN
     RAISE EXCEPTION 'Le champ « % » est incompatible avec les fiches conservées. Une migration des données est nécessaire.', field->>'label';
    END IF;
   END IF;
  END LOOP;
 END LOOP;
 NEW.business_field_types := OLD.business_field_types || alizeon_private.module_field_types(NEW.business_config);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION alizeon_private.check_module_evolution() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER validate_module_evolution BEFORE INSERT OR UPDATE OF business_config, business_field_types
 ON public.companies FOR EACH ROW EXECUTE FUNCTION alizeon_private.check_module_evolution();
