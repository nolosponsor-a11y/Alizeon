BEGIN;
DO $test$
DECLARE
 cid uuid:='20000000-0000-4000-8000-000000000001'; foreign_id uuid:='20000000-0000-4000-8000-000000000002';
 uid uuid:='10000000-0000-4000-8000-000000000002'; ids uuid[]; following uuid[];
 original jsonb;
BEGIN
 SELECT business_config INTO original FROM public.companies WHERE id=cid;
 INSERT INTO public.business_custom_records(company_id,module_key,data,archived)
 SELECT cid,'service_history',jsonb_build_object('client','Équipe '||i,'price',12.50,'type','B'),i=87
 FROM generate_series(1,87) i;
 UPDATE public.companies SET business_config=business_config #- '{modules,0,fields,3}' WHERE id=cid;
 PERFORM set_config('request.jwt.claim.sub',uid::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT array_agg(id) INTO ids FROM public.business_module_search_page(cid,'service_history','EQUIPE',0);
 SELECT array_agg(id) INTO following FROM public.business_module_search_page(cid,'service_history','équipe',40);
 IF cardinality(ids) IS DISTINCT FROM 41 OR cardinality(following) IS DISTINCT FROM 41
    OR ids[41]<>following[1] OR ids[1:40] && following THEN RAISE EXCEPTION 'Invalid pagination'; END IF;
 IF (SELECT count(*) FROM public.business_module_search_page(cid,'service_history','equipe',80))<>7 THEN RAISE EXCEPTION 'Final page'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','équipe 87',0) WHERE archived) THEN RAISE EXCEPTION 'Archived match missing'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','B',0)) THEN RAISE EXCEPTION 'Retired field searched'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','12.50',0)) OR
    NOT EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','12.5',0)) THEN RAISE EXCEPTION 'Numeric scope'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_module_search_page(foreign_id,'service_history','',0))
    OR EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'unknown_module','',0)) THEN RAISE EXCEPTION 'Wrong scope'; END IF;
 BEGIN
  PERFORM public.business_module_search_page(cid,'service_history',repeat('x',201),0);
  RAISE EXCEPTION 'Query limit bypassed' USING ERRCODE='XX000';
 EXCEPTION WHEN raise_exception THEN NULL; END;
 EXECUTE 'RESET ROLE';
 UPDATE public.company_members SET role='staff' WHERE company_id=cid AND user_id=uid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF NOT EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','equipe',0)) THEN RAISE EXCEPTION 'Staff read missing'; END IF;
 EXECUTE 'RESET ROLE';
 UPDATE public.companies SET business_plan='Pro' WHERE id=cid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','',0)) THEN RAISE EXCEPTION 'Pro search'; END IF;
 EXECUTE 'RESET ROLE';
 UPDATE public.companies SET business_plan='Premium',status='suspended' WHERE id=cid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF EXISTS(SELECT 1 FROM public.business_module_search_page(cid,'service_history','',0)) THEN RAISE EXCEPTION 'Suspended search'; END IF;
 EXECUTE 'RESET ROLE';
 IF has_function_privilege('anon','public.business_module_search_page(uuid,text,text,integer)','EXECUTE') THEN RAISE EXCEPTION 'Anonymous search'; END IF;
 RAISE NOTICE 'OK search limits, accents, numbers, archived and hidden fields, pagination, status and tenant isolation';
END $test$;
ROLLBACK;
