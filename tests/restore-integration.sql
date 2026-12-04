-- Integration scenarios: disposable CI database only. Every mutation is rolled back.
DO $guard$ BEGIN IF current_database()<>'alizeon_ci_restore' THEN RAISE EXCEPTION 'CI restore target required'; END IF; END $guard$;
BEGIN;
SET LOCAL statement_timeout='15s';
DO $integration$
DECLARE
 admin_uid uuid:='10000000-0000-4000-8000-000000000001'; owner_uid uuid:='10000000-0000-4000-8000-000000000002'; other_uid uuid:='10000000-0000-4000-8000-000000000003';
 c1 uuid:='20000000-0000-4000-8000-000000000001'; c2 uuid:='20000000-0000-4000-8000-000000000002'; sid uuid:='30000000-0000-4000-8000-000000000001'; resource uuid:='60000000-0000-4000-8000-000000000001';
 pid uuid; created uuid; due_date date; n integer; before_count integer; blocked boolean; s text; plan text; actual_due date;
BEGIN
 -- Transactional admin actions and duplicate submission protection.
 due_date:=(now() AT TIME ZONE 'Indian/Reunion')::date-2;
 IF EXISTS(SELECT 1 FROM public.studio_finance WHERE subscription_id=sid AND period=due_date) THEN due_date:=due_date-1; END IF;
 UPDATE public.studio_subscriptions SET next_due=due_date WHERE id=sid;
 SELECT count(*) INTO before_count FROM public.studio_finance;
 PERFORM set_config('request.jwt.claim.sub',admin_uid::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 PERFORM public.studio_record_subscription(sid,due_date);
 SELECT next_due INTO actual_due FROM public.studio_subscriptions WHERE id=sid;
 IF actual_due IS DISTINCT FROM (due_date+interval '1 month')::date THEN RAISE EXCEPTION 'Wrong next billing date'; END IF;
 IF (SELECT count(*) FROM public.studio_finance)<>before_count+1 THEN RAISE EXCEPTION 'Wrong number of payments'; END IF;
 blocked:=false;
 BEGIN PERFORM public.studio_record_subscription(sid,due_date); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked OR (SELECT count(*) FROM public.studio_finance)<>before_count+1 THEN RAISE EXCEPTION 'Duplicate manual payment'; END IF;
 SELECT id INTO pid FROM public.studio_prospects LIMIT 1;
 SELECT count(*) INTO before_count FROM public.companies;
 created:=public.studio_convert_prospect(pid);
 IF NOT EXISTS(SELECT 1 FROM public.studio_prospects WHERE id=pid AND company_id=created AND status='Converti') THEN RAISE EXCEPTION 'Prospect conversion mismatch'; END IF;
 blocked:=false;
 BEGIN PERFORM public.studio_convert_prospect(pid); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked OR (SELECT count(*) FROM public.companies)<>before_count+1 THEN RAISE EXCEPTION 'Duplicate prospect conversion'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK transactional payments and conversion, duplicate attempts rejected';

 -- Owner cannot cross tenant boundaries; overlapping reservation is rejected.
 PERFORM set_config('request.jwt.claim.sub',owner_uid::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 blocked:=false;
 BEGIN
  INSERT INTO public.business_catalog(company_id,name,price_cents) VALUES(c2,'Forbidden fixture',100);
 EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Cross-tenant insertion allowed'; END IF;
 blocked:=false;
 BEGIN
  INSERT INTO public.business_requests(company_id,resource_id,kind,label,status,starts_at,ends_at) VALUES(c1,resource,'booking','Overlap','confirmed','2026-12-03T08:30:00Z','2026-12-03T09:30:00Z');
 EXCEPTION WHEN exclusion_violation THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Resource overlap allowed'; END IF;
 INSERT INTO public.business_requests(company_id,resource_id,kind,label,status,starts_at,ends_at) VALUES(c1,resource,'booking','Adjacent','confirmed','2026-12-03T09:00:00Z','2026-12-03T10:00:00Z');
 INSERT INTO public.alizeon_notification_reads(user_id,event_key) VALUES(owner_uid,'business:ci:fixture');
 blocked:=false;
 BEGIN INSERT INTO public.alizeon_notification_reads(user_id,event_key) VALUES(other_uid,'business:ci:foreign'); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Other user read marker write allowed'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub',other_uid::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF (SELECT count(*) FROM public.alizeon_notification_reads WHERE event_key='business:ci:fixture')<>0 THEN RAISE EXCEPTION 'Other user notification marker visible'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK tenant writes, booking conflict and notification read isolation';

 -- Plan gates apply on real PostgreSQL RLS.
 PERFORM set_config('request.jwt.claim.sub',owner_uid::text,true);
 FOREACH plan IN ARRAY ARRAY['Essentiel','Pro','Premium'] LOOP
  UPDATE public.companies SET business_plan=plan WHERE id=c1;
  EXECUTE 'SET LOCAL ROLE authenticated';
  SELECT count(*) INTO n FROM public.business_catalog WHERE company_id=c1; IF n<>1 THEN RAISE EXCEPTION 'Catalog missing for %',plan; END IF;
  SELECT count(*) INTO n FROM public.business_contacts WHERE company_id=c1; IF n<>(CASE WHEN plan='Essentiel' THEN 0 ELSE 1 END) THEN RAISE EXCEPTION 'Contact gate for %',plan; END IF;
  SELECT count(*) INTO n FROM public.business_resources WHERE company_id=c1; IF n<>(CASE WHEN plan='Premium' THEN 1 ELSE 0 END) THEN RAISE EXCEPTION 'Resource gate for %',plan; END IF;
  SELECT count(*) INTO n FROM public.business_ledger WHERE company_id=c1; IF n<>(CASE WHEN plan='Premium' THEN 1 ELSE 0 END) THEN RAISE EXCEPTION 'Ledger gate for %',plan; END IF;
  EXECUTE 'RESET ROLE';
 END LOOP;
 RAISE NOTICE 'OK Essentiel, Pro and Premium database gates';

 -- Simulated Stripe entitlements only: no API, webhook or payment invoked.
 UPDATE public.companies SET stripe_test_managed=true,stripe_test_status='active',stripe_test_paid=true,stripe_test_plan='Premium',stripe_test_period_end=now()+interval '1 day' WHERE id=c1;
 IF NOT alizeon_private.company_public_active(c1) THEN RAISE EXCEPTION 'Paid active entitlement denied'; END IF;
 FOREACH s IN ARRAY ARRAY['pending','trialing','past_due','unpaid','canceled','incomplete','incomplete_expired','paused','expired','unlinked'] LOOP
  UPDATE public.companies SET stripe_test_status=s WHERE id=c1;
  IF alizeon_private.company_public_active(c1) THEN RAISE EXCEPTION 'Invalid entitlement %',s; END IF;
 END LOOP;
 UPDATE public.companies SET stripe_test_status='active',stripe_test_paid=false WHERE id=c1;
 IF alizeon_private.company_public_active(c1) THEN RAISE EXCEPTION 'Unpaid entitlement allowed'; END IF;
 UPDATE public.companies SET stripe_test_paid=true,stripe_test_period_end=now()-interval '1 second' WHERE id=c1;
 IF alizeon_private.company_public_active(c1) THEN RAISE EXCEPTION 'Expired entitlement allowed'; END IF;
 UPDATE public.companies SET stripe_test_period_end=now()+interval '1 day',stripe_test_plan='Pro' WHERE id=c1;
 IF alizeon_private.company_public_active(c1) THEN RAISE EXCEPTION 'Incorrect plan allowed'; END IF;
 UPDATE public.companies SET stripe_test_plan='Premium',stripe_test_status='past_due' WHERE id=c1;
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.business_catalog WHERE company_id=c1; IF n<>0 THEN RAISE EXCEPTION 'Unpaid catalog visible'; END IF;
 SELECT count(*) INTO n FROM public.companies WHERE id=c1; IF n<>1 THEN RAISE EXCEPTION 'Owner billing access lost'; END IF;
 EXECUTE 'RESET ROLE';
 EXECUTE 'SET LOCAL ROLE anon';
 SELECT count(slug) INTO n FROM public.business_public_sites WHERE slug='ci-source-a'; IF n<>0 THEN RAISE EXCEPTION 'Unpaid public site visible'; END IF;
 EXECUTE 'RESET ROLE';
 UPDATE public.companies SET stripe_test_status='active' WHERE id=c1;
 EXECUTE 'SET LOCAL ROLE anon';
 SELECT count(slug) INTO n FROM public.business_public_sites WHERE slug='ci-source-a'; IF n<>1 THEN RAISE EXCEPTION 'Paid published site unavailable'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK test billing gates and publication, no Stripe calls';
END $integration$;
ROLLBACK;

-- Separate load scenario: 12,000 temporary rows across the two fictional tenants.
BEGIN;
SET LOCAL statement_timeout='20s';
INSERT INTO public.business_requests(company_id,kind,label)
SELECT c.id,'other','CI request '||g FROM public.companies c CROSS JOIN generate_series(1,6000) g WHERE c.slug IN ('ci-source-a','ci-source-b');
ANALYZE public.business_requests;
DO $load$
DECLARE c1 uuid:='20000000-0000-4000-8000-000000000001'; c2 uuid:='20000000-0000-4000-8000-000000000002'; ids uuid[]:='{}'; cursor_ids uuid[]:='{}'; batch uuid[]; last_id uuid; off integer:=0; n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.business_requests WHERE company_id=c1;
 IF n<>6001 THEN RAISE EXCEPTION 'Unexpected own load rows %',n; END IF;
 IF (SELECT count(*) FROM public.business_requests WHERE company_id=c2)<>0 THEN RAISE EXCEPTION 'Load tenant isolation failure'; END IF;
 LOOP
  SELECT array_agg(id ORDER BY id) INTO batch FROM (SELECT id FROM public.business_requests WHERE company_id=c1 ORDER BY id LIMIT 300 OFFSET off) p;
  EXIT WHEN batch IS NULL;
  ids:=ids||batch; off:=off+cardinality(batch);
 END LOOP;
 IF cardinality(ids)<>6001 OR (SELECT count(DISTINCT id) FROM unnest(ids) id)<>6001 THEN RAISE EXCEPTION 'Load pagination lost or duplicated rows'; END IF;
 LOOP
  SELECT array_agg(id ORDER BY id) INTO batch FROM (SELECT id FROM public.business_requests WHERE company_id=c1 AND (last_id IS NULL OR id>last_id) ORDER BY id LIMIT 300) p;
  EXIT WHEN batch IS NULL;
  cursor_ids:=cursor_ids||batch; last_id:=batch[cardinality(batch)];
 END LOOP;
 IF ids IS DISTINCT FROM cursor_ids THEN RAISE EXCEPTION 'Keyset pagination differs from offset pagination'; END IF;
 RAISE NOTICE 'OK keyset and offset pagination identical over 6,001 rows';
 IF (public.business_requests_page(c1,'',0)->>'total')::integer<>6001 OR jsonb_array_length(public.business_requests_page(c1,'',0)->'rows')<>40 OR jsonb_array_length(public.business_requests_page(c1,'',6000)->'rows')<>1 THEN RAISE EXCEPTION 'Server page count mismatch'; END IF;
 IF (public.business_requests_page(c2,'',0)->>'total')::integer<>0 THEN RAISE EXCEPTION 'Foreign server page visible'; END IF;
 IF (public.business_requests_page(c1,'CI request 5999',0)->>'total')::integer<>1 THEN RAISE EXCEPTION 'Server search mismatch'; END IF;
 RAISE NOTICE 'OK server request pages, complete search and tenant isolation';
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK 12,000 extra rows, 6,001 own requests, complete pagination, zero foreign rows';
END $load$;
SET LOCAL request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
EXPLAIN (ANALYZE, BUFFERS) SELECT id,label,status,created_at,starts_at FROM public.business_requests WHERE company_id='20000000-0000-4000-8000-000000000001' ORDER BY id LIMIT 300 OFFSET 5700;
RESET ROLE;
ROLLBACK;

-- Conditional update on a stale revision must not replace a newer row.
BEGIN;
DO $versions$
DECLARE cid uuid:='20000000-0000-4000-8000-000000000001'; rid uuid; ver bigint; n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT id,row_version INTO rid,ver FROM public.business_catalog WHERE company_id=cid LIMIT 1;
 IF rid IS NULL OR ver IS NULL THEN RAISE EXCEPTION 'Missing versioned fixture'; END IF;
 UPDATE public.business_catalog SET name='Newer fixture' WHERE id=rid AND row_version=ver;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'First versioned write failed'; END IF;
 UPDATE public.business_catalog SET name='Stale fixture' WHERE id=rid AND row_version=ver;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 OR NOT EXISTS(SELECT 1 FROM public.business_catalog WHERE id=rid AND name='Newer fixture' AND row_version=ver+1) THEN RAISE EXCEPTION 'Stale update not blocked'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK atomic version predicate prevents stale overwrite';
END $versions$;
ROLLBACK;

BEGIN;
DO $settings$
DECLARE ver bigint; n integer;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT row_version INTO ver FROM public.studio_settings WHERE id=1;
 UPDATE public.studio_settings SET name='Newer settings fixture' WHERE id=1 AND row_version=ver;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>1 THEN RAISE EXCEPTION 'Settings update failed'; END IF;
 UPDATE public.studio_settings SET name='Stale settings fixture' WHERE id=1 AND row_version=ver;
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 OR NOT EXISTS(SELECT 1 FROM public.studio_settings WHERE id=1 AND name='Newer settings fixture' AND row_version=ver+1) THEN RAISE EXCEPTION 'Stale settings accepted'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK Studio settings revision conflict';
END $settings$;
ROLLBACK;

BEGIN;
DO $client_versions$
DECLARE cid uuid:='20000000-0000-4000-8000-000000000001'; cv bigint; sv bigint; blocked boolean:=false;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT row_version INTO cv FROM public.companies WHERE id=cid;
 SELECT row_version INTO sv FROM public.studio_clients WHERE company_id=cid;
 PERFORM public.studio_save_client_checked(cid,'Updated fictional company','Automobile',NULL,NULL,'Actif','test',cv,sv);
 BEGIN
  PERFORM public.studio_save_client_checked(cid,'Stale fictional company','Automobile',NULL,NULL,'Actif','test',cv,sv);
 EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked OR NOT EXISTS(SELECT 1 FROM public.companies WHERE id=cid AND name='Updated fictional company' AND row_version>cv) THEN RAISE EXCEPTION 'Client revision conflict failed'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 blocked:=false;
 BEGIN PERFORM public.studio_save_client_checked(cid,'Unauthorized','Automobile',NULL,NULL,'Actif','',cv,sv);
 EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Owner called admin RPC'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK checked client edit and admin-only RPC';
END $client_versions$;
ROLLBACK;

BEGIN;
DO $site_versions$
DECLARE cid uuid:='20000000-0000-4000-8000-000000000001'; cv bigint; dv bigint; pv bigint; rev uuid; l text; blocked boolean;
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 FOREACH l IN ARRAY ARRAY['classic','editorial','showcase','compact'] LOOP
  UPDATE public.business_site_settings SET configuration=configuration||jsonb_build_object('layout',l) WHERE company_id=cid;
  SELECT row_version INTO cv FROM public.companies WHERE id=cid;
  SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=cid;
  SELECT row_version INTO pv FROM public.business_public_sites WHERE company_id=cid;
  PERFORM public.studio_publish_managed_site_checked(cid,cv,dv,pv);
  IF NOT EXISTS(SELECT 1 FROM public.business_public_sites WHERE company_id=cid AND layout=l AND published) THEN RAISE EXCEPTION 'Layout publication failed: %',l; END IF;
  blocked:=false;
  BEGIN PERFORM public.studio_publish_managed_site_checked(cid,cv,dv,pv); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
  IF NOT blocked THEN RAISE EXCEPTION 'Stale publication allowed'; END IF;
 END LOOP;
 SELECT id INTO rev FROM public.business_site_revisions WHERE company_id=cid AND snapshot->>'headline' IS NOT NULL LIMIT 1;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=cid;
 PERFORM public.studio_restore_site_draft_checked(cid,rev,dv);
 blocked:=false;
 BEGIN PERFORM public.studio_restore_site_draft_checked(cid,rev,dv); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Stale draft restoration allowed'; END IF;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 blocked:=false;
 BEGIN PERFORM public.studio_publish_managed_site_checked(cid,cv,dv,pv); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Owner called publication RPC'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK four publication layouts, draft revision conflict and admin-only RPC';
END $site_versions$;
ROLLBACK;

-- Public submission limits, isolated fixtures only.
BEGIN;
DO $inquiries$
DECLARE cid uuid:='20000000-0000-4000-8000-000000000001'; i integer; blocked boolean; rid uuid;
BEGIN
 EXECUTE 'SET LOCAL ROLE service_role';
 FOR i IN 1..3 LOOP
  PERFORM public.business_receive_inquiry('ci-source-a','Visitor fixture','same@example.invalid','Fictional request','other');
 END LOOP;
 blocked:=false;
 BEGIN PERFORM public.business_receive_inquiry('ci-source-a','Visitor fixture','SAME@example.invalid','Fictional request','other'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Per-email limit not enforced'; END IF;
 FOR i IN 4..20 LOOP
  PERFORM public.business_receive_inquiry('ci-source-a','Visitor fixture','visitor'||i||'@example.invalid','Fictional request','other');
 END LOOP;
 blocked:=false;
 BEGIN PERFORM public.business_receive_inquiry('ci-source-a','Visitor fixture','extra@example.invalid','Fictional request','other'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Per-company limit not enforced'; END IF;
 EXECUTE 'RESET ROLE';
 IF (SELECT count(*) FROM public.business_requests WHERE company_id=cid AND details->>'source'='public_site')<>20 THEN RAISE EXCEPTION 'Incorrect inquiry count'; END IF;
 UPDATE public.business_public_sites SET published=false WHERE company_id=cid;
 EXECUTE 'SET LOCAL ROLE service_role';
 blocked:=false;
 BEGIN PERFORM public.business_receive_inquiry('ci-source-a','Visitor fixture','visitor@example.invalid','Fictional request','other'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Unpublished form accepted'; END IF;
 EXECUTE 'RESET ROLE';
 EXECUTE 'SET LOCAL ROLE anon';
 blocked:=false;
 BEGIN PERFORM public.business_receive_inquiry('ci-source-a','Visitor fixture','visitor@example.invalid','Fictional request','other'); EXCEPTION WHEN insufficient_privilege THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Direct anonymous submission allowed'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK public inquiry limits, unpublished site and service-only RPC';
END $inquiries$;
ROLLBACK;

BEGIN;
DO $leads$
DECLARE i integer; key uuid; first_id uuid; second_id uuid; blocked boolean;
BEGIN
 EXECUTE 'SET LOCAL ROLE service_role';
 key:=gen_random_uuid();
 first_id:=public.alizeon_receive_test_lead(key,'Fictional lead','Automobile','lead@example.com','Pro','Fictional project');
 second_id:=public.alizeon_receive_test_lead(key,'Fictional lead','Automobile','lead@example.com','Pro','Fictional project');
 IF first_id IS DISTINCT FROM second_id OR first_id IS NULL THEN RAISE EXCEPTION 'Lead idempotency failed'; END IF;
 FOR i IN 2..10 LOOP
  PERFORM public.alizeon_receive_test_lead(gen_random_uuid(),'Fictional lead','Automobile','lead@example.com','Pro','Fictional project');
 END LOOP;
 blocked:=false;
 BEGIN PERFORM public.alizeon_receive_test_lead(gen_random_uuid(),'Fictional lead','Automobile','lead@example.com','Pro','Fictional project'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Lead rate limit not enforced'; END IF;
 blocked:=false;
 BEGIN PERFORM public.alizeon_receive_test_lead(gen_random_uuid(),'Fictional lead','Automobile','lead@example.invalid','Pro','Fictional project'); EXCEPTION WHEN raise_exception THEN blocked:=true; END;
 IF NOT blocked THEN RAISE EXCEPTION 'Non-fixture email allowed'; END IF;
 EXECUTE 'RESET ROLE';
 IF (SELECT count(*) FROM public.alizeon_test_lead_receipts)<>10 THEN RAISE EXCEPTION 'Incorrect lead receipt count'; END IF;
 RAISE NOTICE 'OK test lead idempotency, hourly limit and fictional email restriction';
END $leads$;
ROLLBACK;

-- Explicit collaborator role matrix on the restored fictional database.
BEGIN;
DO $roles$
DECLARE c1 uuid:='20000000-0000-4000-8000-000000000001'; c2 uuid:='20000000-0000-4000-8000-000000000002'; u uuid:='10000000-0000-4000-8000-000000000002'; r text; n integer;
BEGIN
 UPDATE public.companies SET business_plan='Premium' WHERE id=c1;
 PERFORM set_config('request.jwt.claim.sub',u::text,true);
 FOREACH r IN ARRAY ARRAY['owner','manager','staff'] LOOP
  UPDATE public.company_members SET role=r WHERE company_id=c1 AND user_id=u;
  EXECUTE 'SET LOCAL ROLE authenticated';
  IF (SELECT count(*) FROM public.business_catalog WHERE company_id=c1)<>1 THEN RAISE EXCEPTION 'Catalog read missing for %',r; END IF;
  IF (SELECT count(*) FROM public.business_catalog WHERE company_id=c2)<>0 THEN RAISE EXCEPTION 'Foreign read for %',r; END IF;
  UPDATE public.business_catalog SET name='Fixture role check' WHERE company_id=c1;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>(CASE WHEN r='staff' THEN 0 ELSE 1 END) THEN RAISE EXCEPTION 'Wrong write scope for %: %',r,n; END IF;
  UPDATE public.business_catalog SET name='Forbidden' WHERE company_id=c2;
  GET DIAGNOSTICS n=ROW_COUNT;
  IF n<>0 THEN RAISE EXCEPTION 'Foreign write for %',r; END IF;
  EXECUTE 'RESET ROLE';
 END LOOP;
 RAISE NOTICE 'OK owner manager staff catalog read/write and tenant isolation';
END $roles$;
ROLLBACK;

-- Imported sites: draft privacy, publication, version history and tenant rights.
BEGIN;
DO $v2$
DECLARE cid uuid:='20000000-0000-4000-8000-000000000001'; cv bigint; dv bigint; pv bigint; rev uuid; n integer;
site jsonb:='{"title":"Site fictif","html":"<h1>Salon</h1>","css":"h1{color:#222}"}';
BEGIN
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 UPDATE public.business_site_settings SET custom_site=site WHERE company_id=cid;
 SELECT row_version INTO cv FROM public.companies WHERE id=cid;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=cid;
 SELECT row_version INTO pv FROM public.business_public_sites WHERE company_id=cid;
 IF EXISTS(SELECT 1 FROM public.business_public_sites WHERE company_id=cid AND custom_site IS NOT NULL) THEN RAISE EXCEPTION 'Draft leaked before publication'; END IF;
 PERFORM public.studio_publish_managed_site_checked(cid,cv,dv,pv);
 IF NOT EXISTS(SELECT 1 FROM public.business_public_sites WHERE company_id=cid AND custom_site=site) THEN RAISE EXCEPTION 'Import not published'; END IF;
 UPDATE public.business_site_settings SET custom_site=NULL WHERE company_id=cid;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=cid;
 SELECT row_version INTO pv FROM public.business_public_sites WHERE company_id=cid;
 SELECT row_version INTO cv FROM public.companies WHERE id=cid;
 PERFORM public.studio_publish_managed_site_checked(cid,cv,dv,pv);
 SELECT id INTO rev FROM public.business_site_revisions WHERE company_id=cid AND custom_site=site ORDER BY created_at DESC LIMIT 1;
 IF rev IS NULL THEN RAISE EXCEPTION 'Imported version missing'; END IF;
 SELECT row_version INTO dv FROM public.business_site_settings WHERE company_id=cid;
 PERFORM public.studio_restore_site_draft_checked(cid,rev,dv);
 IF NOT EXISTS(SELECT 1 FROM public.business_site_settings WHERE company_id=cid AND custom_site=site) THEN RAISE EXCEPTION 'Imported draft not restored'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_public_sites WHERE company_id=cid AND custom_site IS NOT NULL) THEN RAISE EXCEPTION 'Restoring draft published it'; END IF;
 UPDATE public.companies SET business_config='{"title":"Salon personnalisé"}' WHERE id=cid;
 EXECUTE 'RESET ROLE';
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 UPDATE public.companies SET business_config='{}' WHERE id=cid; GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'Tenant edited admin configuration'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_site_settings WHERE company_id=cid) THEN RAISE EXCEPTION 'Tenant reads draft'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK V2 imported draft, publication, restoration and member isolation';
END $v2$;
ROLLBACK;

BEGIN;
DO $modules$
DECLARE cid uuid:='20000000-0000-4000-8000-000000000001'; other uuid:='20000000-0000-4000-8000-000000000002'; uid uuid:='10000000-0000-4000-8000-000000000002'; n integer; rid uuid; blocked boolean; original jsonb; v bigint;
BEGIN
 SELECT business_config INTO original FROM public.companies WHERE id=cid;
 PERFORM set_config('request.jwt.claim.sub',uid::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF (SELECT count(*) FROM public.business_custom_records WHERE company_id=cid)<>1 THEN RAISE EXCEPTION 'Owner cannot see extension'; END IF;
 INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(cid,'service_history','{"client":"Second fictif","price":12.5,"date":"2026-12-03","type":"B"}') RETURNING id,row_version INTO rid,v;
 UPDATE public.business_custom_records SET data='{"client":"Second modifié","price":12.5,"date":"2026-12-03","type":"B"}' WHERE id=rid AND row_version=v;
 GET DIAGNOSTICS n=ROW_COUNT;IF n<>1 THEN RAISE EXCEPTION 'Custom update failed'; END IF;
 UPDATE public.business_custom_records SET archived=true WHERE id=rid AND row_version=v;
 GET DIAGNOSTICS n=ROW_COUNT;IF n<>0 THEN RAISE EXCEPTION 'Stale custom write accepted'; END IF;
 blocked:=false;BEGIN INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(cid,'service_history','{"price":12}'); EXCEPTION WHEN raise_exception THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Missing required custom field accepted'; END IF;
 blocked:=false;BEGIN INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(cid,'service_history','{"client":"X","price":"bad"}'); EXCEPTION WHEN raise_exception THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Bad custom type accepted'; END IF;
 blocked:=false;BEGIN INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(other,'service_history','{"client":"X"}'); EXCEPTION WHEN insufficient_privilege OR raise_exception THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Foreign custom write accepted'; END IF;
 IF EXISTS(SELECT 1 FROM public.business_custom_records WHERE company_id=other) THEN RAISE EXCEPTION 'Foreign custom read'; END IF;
 -- Direct writes must not bypass the field validators or change the record scope.
 blocked:=false;BEGIN INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(cid,'service_history','{"client":"X","price":12.345}'); EXCEPTION WHEN raise_exception THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Invalid custom decimal precision accepted'; END IF;
 blocked:=false;BEGIN INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(cid,'service_history','{"client":"X","type":"Unknown"}'); EXCEPTION WHEN raise_exception THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Invalid custom option accepted'; END IF;
 blocked:=false;BEGIN INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES(cid,'service_history','{"client":"X","date":"2026-02-30"}'); EXCEPTION WHEN datetime_field_overflow OR invalid_datetime_format OR raise_exception THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Invalid custom date accepted'; END IF;
 blocked:=false;BEGIN UPDATE public.business_custom_records SET company_id=other WHERE id=rid; EXCEPTION WHEN insufficient_privilege THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Custom record tenant column writable'; END IF;
 blocked:=false;BEGIN UPDATE public.business_custom_records SET module_key='other_module' WHERE id=rid; EXCEPTION WHEN insufficient_privilege THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Custom record module column writable'; END IF;
 blocked:=false;BEGIN DELETE FROM public.business_custom_records WHERE id=rid; EXCEPTION WHEN insufficient_privilege THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Custom record deletion allowed'; END IF;
 EXECUTE 'RESET ROLE';
 UPDATE public.company_members SET role='staff' WHERE company_id=cid AND user_id=uid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 UPDATE public.business_custom_records SET archived=true WHERE id=rid;GET DIAGNOSTICS n=ROW_COUNT;IF n<>0 THEN RAISE EXCEPTION 'Staff modified custom record';END IF;
 EXECUTE 'RESET ROLE';
 UPDATE public.company_members SET role='owner' WHERE company_id=cid AND user_id=uid;
 UPDATE public.companies SET business_config='{}' WHERE id=cid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF EXISTS(SELECT 1 FROM public.business_custom_records WHERE company_id=cid) THEN RAISE EXCEPTION 'Disabled extension visible'; END IF;
 EXECUTE 'RESET ROLE';
 IF (SELECT count(*) FROM public.business_custom_records WHERE company_id=cid)<>2 THEN RAISE EXCEPTION 'Disabled extension lost data'; END IF;
 UPDATE public.companies SET business_config=original WHERE id=cid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF (SELECT count(*) FROM public.business_custom_records WHERE company_id=cid)<>2 THEN RAISE EXCEPTION 'Restored extension missing data before downgrade'; END IF;
 EXECUTE 'RESET ROLE';
 UPDATE public.companies SET business_plan='Pro' WHERE id=cid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF EXISTS(SELECT 1 FROM public.business_custom_records WHERE company_id=cid) THEN RAISE EXCEPTION 'Downgraded company can read Premium records'; END IF;
 EXECUTE 'RESET ROLE';
 IF (SELECT count(*) FROM public.business_custom_records WHERE company_id=cid)<>2 THEN RAISE EXCEPTION 'Downgrade lost custom data'; END IF;
 UPDATE public.companies SET business_plan='Premium' WHERE id=cid;
 EXECUTE 'SET LOCAL ROLE authenticated';
 IF (SELECT count(*) FROM public.business_custom_records WHERE company_id=cid)<>2 THEN RAISE EXCEPTION 'Restored extension missing data'; END IF;
 EXECUTE 'RESET ROLE';
 EXECUTE 'SET LOCAL ROLE anon';blocked:=false;
 BEGIN PERFORM count(*) FROM public.business_custom_records;EXCEPTION WHEN insufficient_privilege THEN blocked:=true;END;
 IF NOT blocked THEN RAISE EXCEPTION 'Anon accessed extension'; END IF;
 EXECUTE 'RESET ROLE';
 RAISE NOTICE 'OK V2 extension owner CRUD, type validation, version conflicts, staff, tenant isolation, data preservation and anon denial';
END $modules$;
ROLLBACK;
