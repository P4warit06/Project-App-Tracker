#!/usr/bin/env bash
# Runs the access-rule tests in a throwaway database.
# Needs a local Postgres; set PGHOST / PGUSER if yours is not the default.
set -euo pipefail

cd "$(dirname "$0")"
db="rls_test_$$"

createdb "$db"
trap 'dropdb --if-exists "$db"' EXIT

psql -q -v ON_ERROR_STOP=1 -d "$db" -f supabase_stub.sql
for migration in ../migrations/*.sql; do
	psql -q -v ON_ERROR_STOP=1 -d "$db" -f "$migration"
done
psql -q -d "$db" -o /dev/null -f rls.sql
echo "All access-rule tests passed."
