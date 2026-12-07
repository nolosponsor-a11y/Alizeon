-- All changes below roll back. The applicant is the Studio administrator.
BEGIN;
SET LOCAL request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
DO $test$
DECLARE
 cid uuid := '20000000-0000-4000-8000-000000000001';
 original jsonb; candidate jsonb; saved_version bigint; saved_data jsonb;
BEGIN
 SELECT business_config, row_version INTO STRICT original,saved_version FROM public.companies WHERE id=cid;
 SELECT data INTO STRICT saved_data FROM public.business_custom_records WHERE company_id=cid;
 UPDATE public.business_custom_records SET archived=true WHERE company_id=cid;
 FOR candidate IN SELECT value FROM jsonb_array_elements(jsonb_build_array(
  jsonb_set(original,'{modules,0,fields,1,type}','"text"'),
  jsonb_set(original,'{modules,0,fields,3,options}','["B"]'),
  jsonb_set(original,'{modules,0,fields,1,required}','true'),
  jsonb_insert(original,'{modules,0,fields,0}','{"key":"extra","type":"text","label":"Extra","required":true}')
 )) LOOP
  BEGIN
   UPDATE public.companies SET business_config=candidate WHERE id=cid;
   RAISE EXCEPTION 'incompatible definition accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
 END LOOP;
 IF (SELECT row_version FROM public.companies WHERE id=cid)<>saved_version THEN RAISE EXCEPTION 'version changed on rejection'; END IF;
 UPDATE public.companies SET business_config='{}',business_config_previous=original WHERE id=cid;
 -- A second unrelated edit removes the previous configuration as a source of type information.
 UPDATE public.companies SET business_config_previous='{}',business_field_types='{}' WHERE id=cid;
 FOR candidate IN SELECT value FROM jsonb_array_elements(jsonb_build_array(
  jsonb_set(original,'{modules,0,fields,2,type}','"text"'),
  jsonb_set(original,'{modules,0,fields,3,options}','["B"]'),
  jsonb_insert(original,'{modules,0,fields,0}','{"key":"extra","type":"text","label":"Extra","required":true}')
 )) LOOP
  BEGIN
   UPDATE public.companies SET business_config=candidate WHERE id=cid;
   RAISE EXCEPTION 'incompatible reactivation accepted' USING ERRCODE='XX000';
  EXCEPTION WHEN raise_exception THEN NULL;
  END;
 END LOOP;
 UPDATE public.companies SET business_config_previous=original WHERE id=cid;
 UPDATE public.companies SET business_config=business_config_previous WHERE id=cid;
 -- Optional additions and extra allowed choices are compatible.
 UPDATE public.companies SET business_config=jsonb_insert(jsonb_set(original,'{modules,0,fields,3,options}','["A","B","C"]'),
  '{modules,0,fields,0}','{"key":"extra","type":"number","label":"Extra"}') WHERE id=cid;
 IF NOT EXISTS(SELECT 1 FROM public.business_custom_records WHERE company_id=cid AND archived AND data=saved_data) THEN
  RAISE EXCEPTION 'historical record changed';
 END IF;
 IF has_table_privilege('authenticated','alizeon_private.module_write_mutex','UPDATE') THEN RAISE EXCEPTION 'mutex table writable'; END IF;
 RAISE NOTICE 'OK incompatible edits and reactivations rejected, compatible restoration and archived data preserved';
END $test$;
ROLLBACK;
