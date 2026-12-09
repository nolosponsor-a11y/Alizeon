#!/usr/bin/env bash
# GitHub Actions only. No Supabase credentials, remote URL or production database.
set -euo pipefail
[[ "${GITHUB_ACTIONS:-}" == true && "${DB_CONTAINER:-}" =~ ^[0-9a-f]{64}$ ]] || { echo "Disposable CI container required"; exit 1; }
[[ "$(docker inspect --format '{{.Config.Image}}' "$DB_CONTAINER")" == postgres:17 ]] || { echo "Unexpected CI image"; exit 1; }
db() { local name="$1"; shift; docker exec -i "$DB_CONTAINER" psql -X -h /var/run/postgresql -U postgres -v ON_ERROR_STOP=1 -d "$name" "$@"; }
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
for name in alizeon_ci_source alizeon_ci_restore; do
 db postgres -q -c "CREATE DATABASE $name;"
 db "$name" -q < tests/restore-bootstrap.sql
 for migration in supabase/migrations/*.sql; do
  echo "Apply $migration to $name"
  db "$name" -q < "$migration"
 done
done
db alizeon_ci_source -q < tests/restore-seed.sql
snapshot() {
 db "$1" -Atq <<'SQL'
BEGIN;
SET LOCAL request.jwt.claim.sub='10000000-0000-4000-8000-000000000001';
SET LOCAL ROLE authenticated;
SELECT public.studio_export_snapshot();
COMMIT;
SQL
}
snapshot alizeon_ci_source > "$tmp/source.json"
node tests/restore-rehearsal.cjs legacy-fixture "$tmp/source.json" "$tmp/legacy.json"
node tests/restore-rehearsal.cjs prepare "$tmp/source.json" "$tmp/restore.sql"
db alizeon_ci_restore -q < "$tmp/restore.sql"
snapshot alizeon_ci_restore > "$tmp/target.json"
node tests/restore-rehearsal.cjs compare "$tmp/source.json" "$tmp/target.json"
db alizeon_ci_restore -q < tests/restore-checks.sql
echo "OK restored RLS, triggers and excluded data"
db alizeon_ci_restore -q < tests/restore-integration.sql
db alizeon_ci_restore -q < tests/loyalty-integration.sql
db alizeon_ci_restore -q < tests/loyalty-cards.sql
echo 'OK isolated business integration and load scenarios'

db alizeon_ci_restore -q < tests/module-evolution.sql
db alizeon_ci_restore -q < tests/module-search.sql
source tests/module-concurrency.sh

# Two independent authenticated connections competing for the same revision.
# The restored database is disposable, and no credentials for a remote DB exist here.
fixture_id='40000000-0000-4000-8000-000000000001'
version="$(db alizeon_ci_restore -Atq -c "SELECT row_version FROM public.business_catalog WHERE id='$fixture_id'")"
[[ "$version" =~ ^[0-9]+$ ]]
version_writer() {
 local name="$1" delay="$2"
 db alizeon_ci_restore -Atq <<SQL
BEGIN;
SET LOCAL statement_timeout='15s';
SET LOCAL request.jwt.claim.sub='10000000-0000-4000-8000-000000000002';
SET LOCAL ROLE authenticated;
WITH changed AS (
 UPDATE public.business_catalog SET name='$name'
 WHERE id='$fixture_id' AND row_version=$version
 RETURNING id
) SELECT count(*) FROM changed;
SELECT pg_sleep($delay);
COMMIT;
SQL
}
version_writer 'Concurrent writer A' 2 > "$tmp/writer-a" &
writer_a=$!
version_writer 'Concurrent writer B' 0 > "$tmp/writer-b" &
writer_b=$!
wait "$writer_a"
wait "$writer_b"
results="$(cat "$tmp/writer-a" "$tmp/writer-b" | grep -E '^[01]$' | sort | tr '\n' ' ')"
[[ "$results" == '0 1 ' ]]
final_version="$(db alizeon_ci_restore -Atq -c "SELECT row_version FROM public.business_catalog WHERE id='$fixture_id'")"
[[ "$final_version" == "$((version+1))" ]]
echo 'OK two independent writers: one accepted, one rejected, one revision increment'
# Recreate ONLY the disposable restore database and rehearse a pre-revision snapshot.
db postgres -q -c 'DROP DATABASE alizeon_ci_restore;'
db postgres -q -c 'CREATE DATABASE alizeon_ci_restore;'
db alizeon_ci_restore -q < tests/restore-bootstrap.sql
for migration in supabase/migrations/*.sql; do db alizeon_ci_restore -q < "$migration"; done
node tests/restore-rehearsal.cjs prepare "$tmp/legacy.json" "$tmp/legacy-restore.sql"
db alizeon_ci_restore -q < "$tmp/legacy-restore.sql"
snapshot alizeon_ci_restore > "$tmp/legacy-target.json"
node tests/restore-rehearsal.cjs compare "$tmp/legacy.json" "$tmp/legacy-target.json"
db alizeon_ci_restore -q < tests/restore-checks.sql
echo 'OK legacy snapshot without revision columns restored in disposable database'
