-- Read-only snapshot/schema round-trip audit. No export contents returned or saved.
-- Run only against the Alizeon project using an authorized administrative SQL connection.
-- Does not insert data, replay triggers, or restore Auth/Stripe.
DO $audit$
DECLARE
 admin_uid uuid; snap jsonb; table_name text; original jsonb; restored jsonb; missing_count bigint; checked integer:=0;
 expected text[]:=ARRAY['companies','company_members','studio_admins','studio_settings','studio_prospects','studio_clients','studio_sites','studio_subscriptions','studio_finance','studio_planning','studio_support','studio_documents','business_catalog','business_contacts','business_ledger','business_public_sites','business_requests','business_resources','business_site_change_requests','business_site_settings','business_site_revisions','business_tasks','alizeon_audit_log'];
BEGIN
 SELECT user_id INTO admin_uid FROM public.studio_admins LIMIT 1;
 IF admin_uid IS NULL THEN RAISE EXCEPTION 'No Studio administrator for snapshot audit'; END IF;
 PERFORM set_config('request.jwt.claim.sub',admin_uid::text,true);
 PERFORM set_config('request.jwt.claims',json_build_object('sub',admin_uid,'role','authenticated')::text,true);
 EXECUTE 'SET LOCAL ROLE authenticated';
 snap:=public.studio_export_snapshot();
 IF snap->>'format'<>'alizeon-data-export-v2' OR (SELECT count(*) FROM jsonb_object_keys(snap->'tables'))<>cardinality(expected) THEN RAISE EXCEPTION 'Unexpected export format/table count'; END IF;
 FOREACH table_name IN ARRAY expected LOOP
  IF jsonb_typeof(snap->'tables'->table_name) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Missing table %',table_name; END IF;
  SELECT coalesce(jsonb_agg(x ORDER BY x::text),'[]'::jsonb) INTO original FROM jsonb_array_elements(snap->'tables'->table_name) AS e(x);
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text),''[]''::jsonb) FROM jsonb_populate_recordset(NULL::public.%I,$1) x',table_name) INTO restored USING snap->'tables'->table_name;
  IF restored IS DISTINCT FROM original THEN RAISE EXCEPTION 'Schema round-trip differs for %',table_name; END IF;
  EXECUTE format('SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text),''[]''::jsonb) FROM public.%I x',table_name) INTO restored;
  IF restored IS DISTINCT FROM original THEN RAISE EXCEPTION 'Export differs from visible source for %',table_name; END IF;
  SELECT count(*) INTO missing_count
  FROM jsonb_array_elements(snap->'tables'->table_name) AS e(x)
  JOIN pg_attribute a ON a.attrelid=to_regclass('public.'||table_name) AND a.attnum>0 AND NOT a.attisdropped AND a.attnotnull
  WHERE NOT (x ? a.attname) OR x->a.attname='null'::jsonb;
  IF missing_count<>0 THEN RAISE EXCEPTION 'Missing required field in %',table_name; END IF;
  checked:=checked+1;
 END LOOP;
 EXECUTE 'RESET ROLE';
 IF checked<>23 THEN RAISE EXCEPTION 'Unexpected audit count'; END IF;
END $audit$;
