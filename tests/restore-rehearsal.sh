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
node tests/restore-rehearsal.cjs prepare "$tmp/source.json" "$tmp/restore.sql"
db alizeon_ci_restore -q < "$tmp/restore.sql"
snapshot alizeon_ci_restore > "$tmp/target.json"
node tests/restore-rehearsal.cjs compare "$tmp/source.json" "$tmp/target.json"
db alizeon_ci_restore -q < tests/restore-checks.sql
echo "OK restored RLS, triggers and excluded data"
db alizeon_ci_restore -q < tests/restore-integration.sql
echo 'OK isolated business integration and load scenarios'
