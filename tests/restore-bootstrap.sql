-- CI only: minimal Auth compatibility for disposable PostgreSQL 17 databases.
-- Never use this file to configure the actual Supabase project.
DO $bootstrap$
BEGIN
 IF current_database() NOT IN ('alizeon_ci_source','alizeon_ci_restore') THEN
  RAISE EXCEPTION 'Disposable CI database required';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='anon') THEN CREATE ROLE anon NOLOGIN; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='authenticated') THEN CREATE ROLE authenticated NOLOGIN; END IF;
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='service_role') THEN CREATE ROLE service_role NOLOGIN BYPASSRLS; END IF;
END $bootstrap$;
-- Mirror the platform's public-table RLS default only in the CI databases.
CREATE FUNCTION public.rls_auto_enable() RETURNS event_trigger LANGUAGE plpgsql SET search_path='pg_catalog' AS $rls$
DECLARE cmd record; tbl name;
BEGIN
 FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands() WHERE schema_name='public' AND object_type IN ('table','partitioned table') LOOP
  SELECT relname INTO tbl FROM pg_class WHERE oid=cmd.objid;
  EXECUTE format('ALTER TABLE %I.%I ENABLE ROW LEVEL SECURITY',cmd.schema_name,tbl);
 END LOOP;
END $rls$;
CREATE EVENT TRIGGER alizeon_ci_rls_default ON ddl_command_end WHEN TAG IN ('CREATE TABLE','CREATE TABLE AS','SELECT INTO') EXECUTE FUNCTION public.rls_auto_enable();
CREATE SCHEMA extensions;
CREATE SCHEMA auth;
CREATE TABLE auth.users(id uuid PRIMARY KEY);
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $uid$
 SELECT COALESCE(NULLIF(current_setting('request.jwt.claim.sub',true),''),NULLIF(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid
$uid$;
GRANT USAGE ON SCHEMA public,auth,extensions TO anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION auth.uid() TO anon,authenticated,service_role;
-- Auth is deliberately not restored by the application snapshot.
INSERT INTO auth.users(id) VALUES
 ('10000000-0000-4000-8000-000000000001'),
 ('10000000-0000-4000-8000-000000000002'),
 ('10000000-0000-4000-8000-000000000003');
