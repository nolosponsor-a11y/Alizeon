# Sourced by the disposable restore rehearsal. Observe the first writer holding
# its transaction before starting its competitor; grabbing the lock out of order
# would make an unsynchronised race test pass by accident.
cid=20000000-0000-4000-8000-000000000001
admin_uid=10000000-0000-4000-8000-000000000001
owner_uid=10000000-0000-4000-8000-000000000002
missing_type="INSERT INTO public.business_custom_records(company_id,module_key,data) VALUES ('$cid','service_history','{\"client\":\"Concurrent fixture\"}');"
# Removing/reintroducing an optional field is allowed when all existing rows
# satisfy the new required field. Existing fixture records already specify it.
db alizeon_ci_restore -q -c "UPDATE public.companies SET business_config=business_config #- '{modules,0,fields,3}' WHERE id='$cid';"
restore_type="UPDATE public.companies SET business_config=jsonb_insert(business_config,'{modules,0,fields,3}','{\"key\":\"type\",\"label\":\"Type\",\"type\":\"choice\",\"required\":true,\"options\":[\"A\",\"B\"]}') WHERE id='$cid';"
module_race() {
 local leader_uid="$1" leader_sql="$2" follower_uid="$3" follower_sql="$4" state ready=false
 db alizeon_ci_restore -q > "$tmp/module-leader" 2>&1 <<SQL &
BEGIN;
SET LOCAL application_name='alizeon_fixture_module_writer';
SET LOCAL request.jwt.claim.sub='$leader_uid';
SET LOCAL ROLE authenticated;
$leader_sql
SELECT pg_sleep(3);
COMMIT;
SQL
 local pid=$!
 for i in {1..60}; do
  state="$(db alizeon_ci_restore -Atq -c "SELECT count(*) FROM pg_stat_activity WHERE application_name='alizeon_fixture_module_writer' AND wait_event='PgSleep'")"
  if [[ "$state" = 1 ]]; then ready=true; break; fi
  sleep .05
 done
 [[ "$ready" = true ]] || { wait "$pid"; return 1; }
 if db alizeon_ci_restore -q > "$tmp/module-follower" 2>&1 <<SQL
\set VERBOSITY verbose
BEGIN;
SET LOCAL statement_timeout='15s';
SET LOCAL request.jwt.claim.sub='$follower_uid';
SET LOCAL ROLE authenticated;
$follower_sql
COMMIT;
SQL
 then echo 'Both incompatible writes committed'; return 1; fi
 wait "$pid"
 grep -q 'P0001:.*Champ obligatoire' "$tmp/module-follower"
}
module_race "$owner_uid" "$missing_type" "$admin_uid" "$restore_type"
# Roll back only the fictional row before reversing the order of the race.
db alizeon_ci_restore -q -c "DELETE FROM public.business_custom_records WHERE company_id='$cid' AND data->>'client'='Concurrent fixture';"
module_race "$admin_uid" "$restore_type" "$owner_uid" "$missing_type"
echo 'OK concurrent schema and record writes in both orders'
