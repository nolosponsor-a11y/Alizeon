-- CI only: restored data and permissions, without modifying persistent test fixtures.
DO $check$
DECLARE n integer; own_id uuid:='20000000-0000-4000-8000-000000000001'; foreign_id uuid:='20000000-0000-4000-8000-000000000002';
BEGIN
 IF current_database()<>'alizeon_ci_restore' THEN RAISE EXCEPTION 'CI restore target required'; END IF;
 IF EXISTS(SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND NOT c.relrowsecurity) THEN RAISE EXCEPTION 'Restored schema missing RLS'; END IF;
 IF EXISTS(SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND NOT t.tgisinternal AND t.tgenabled='D') THEN RAISE EXCEPTION 'Disabled business trigger'; END IF;
 IF (SELECT count(*) FROM public.alizeon_stripe_test_events)<>0 OR (SELECT count(*) FROM public.alizeon_stripe_test_company_billing)<>0 OR (SELECT count(*) FROM public.alizeon_notification_reads)<>0 THEN RAISE EXCEPTION 'Unexpected excluded records'; END IF;
 PERFORM set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 SELECT count(*) INTO n FROM public.companies WHERE id=own_id; IF n<>1 THEN RAISE EXCEPTION 'Owner cannot see restored company'; END IF;
 SELECT count(*) INTO n FROM public.companies WHERE id=foreign_id; IF n<>0 THEN RAISE EXCEPTION 'Foreign company visible'; END IF;
 SELECT count(*) INTO n FROM public.business_catalog WHERE company_id=own_id; IF n<>1 THEN RAISE EXCEPTION 'Restored own catalog unavailable'; END IF;
 SELECT count(*) INTO n FROM public.business_catalog WHERE company_id=foreign_id; IF n<>0 THEN RAISE EXCEPTION 'Foreign catalog visible'; END IF;
 SELECT count(*) INTO n FROM public.studio_settings; IF n<>0 THEN RAISE EXCEPTION 'Studio settings visible to owner'; END IF;
 EXECUTE 'RESET ROLE';
END $check$;
