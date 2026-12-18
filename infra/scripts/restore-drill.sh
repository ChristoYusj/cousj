#!/usr/bin/env bash
# restore-drill.sh (design 01 §13.2-§13.3; B17): proves the backup can be restored, and how long that takes.
# It restores the latest snapshot into a scratch database restore_drill_<UTC time> (never the live one),
# checks it against the snapshot's manifest, runs the database checks of smoke.sh that need no running stack,
# then drops the scratch database, also when a check fails. Exit 0 = the backup restores and matches.
# Checks: the applied migrations equal the manifest's; every table of the manifest exists with a row count
# between the lowest and highest seen while dumping; pg_net is closed to members; Realtime takes private
# channels only. On success it writes backups/drill_ok (time and seconds: the RTO evidence).
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"
# shellcheck source=lib/backup.sh
. "$SCRIPT_DIR/lib/backup.sh"

backup_config
mkdir -p "$COUSJ_ROOT/backups"
exec 9>"$COUSJ_ROOT/backup.lock"
flock -n 9 || die 'another backup or restore is running'
umask 077
stamp="$(date -u +%Y%m%d%H%M%S)"
drill_db="restore_drill_$stamp"
restore_dir="$(mktemp -d "$COUSJ_ROOT/restore.XXXXXX")"
failures=0
pass() { printf 'PASS %s\n' "$1"; }
fail() {
  printf 'FAIL %s\n' "$1"
  failures=$((failures + 1))
}
cleanup() {
  rm -rf "$restore_dir"
  if [[ -n "$SCRATCH_CREATED" ]]; then drop_scratch "$SCRATCH_CREATED"; fi
}
trap cleanup EXIT

restore_snapshot latest "$restore_dir" || exit 1
verify_dump || exit 1
restore_scratch "$drill_db" || {
  fail 'the dump does not restore into a scratch database'
  exit 1
}
pass "the latest snapshot restored into $drill_db"

manifest="$STAGE_RESTORED/manifest.txt"
expected="$(grep '^migrations|' "$manifest" | head -n 1 | cut -d'|' -f2-)"
if [[ -n "$expected" && "$(migrations_line "$drill_db")" == "$expected" ]]; then
  pass "the applied migrations match the manifest ($expected)"
else
  fail 'the applied migrations differ from the manifest'
fi

counts="$(row_counts "$drill_db")"
rows=0
while IFS='|' read -r kind table lo hi; do
  [[ "$kind" == rows ]] || continue
  rows=$((rows + 1))
  if ! [[ "$lo" =~ ^(0|[1-9][0-9]{0,17})$ && "$hi" =~ ^(0|[1-9][0-9]{0,17})$ ]]; then # the manifest is data from the repository: never a bash expression
    fail "the manifest range of $table is not a pair of numbers"
    continue
  fi
  n="$(grep -F -- "$table|" <<<"$counts" | head -n 1 | cut -d'|' -f2)"
  if ! [[ "$n" =~ ^(0|[1-9][0-9]{0,17})$ ]]; then
    fail "table $table is missing after the restore"
  elif ((n < lo || n > hi)); then
    fail "table $table has $n rows after the restore; the manifest says $lo to $hi"
  fi
done <"$manifest"
if ((rows == 0)); then fail 'the manifest lists no table'; else pass "$rows tables checked against the manifest"; fi

net_open="$(pg_sql "$drill_db" "select count(*) from (values ('anon'), ('authenticated')) r(role)
  where has_schema_privilege(r.role, 'net', 'usage')
     or has_table_privilege(r.role, 'net.http_request_queue', 'select,insert,update,delete')
     or has_table_privilege(r.role, 'net._http_response', 'select,insert,update,delete')
     or exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                where n.nspname = 'net' and has_function_privilege(r.role, p.oid, 'execute'))")"
if [[ "$net_open" == 0 ]]; then pass 'pg_net is closed to anon and authenticated'; else fail 'pg_net is open to members'; fi
if [[ "$(pg_sql "$drill_db" "select private_only from _realtime.tenants where external_id = 'realtime-dev'")" == t ]]; then
  pass 'Realtime accepts private channels only'
else
  fail 'Realtime private_only is not true'
fi

if ((failures > 0)); then
  printf 'drill: %d check(s) failed\n' "$failures"
  exit 1
fi
printf '%s %s seconds\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$SECONDS" >"$COUSJ_ROOT/backups/drill_ok"
printf 'drill: OK (restored and checked in %s seconds)\n' "$SECONDS"
