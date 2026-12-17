#!/usr/bin/env bash
# backup.sh [--pre-deploy] (design 01 §13.1-§13.2; B17): a dump of the database and the storage files, pushed
# to an encrypted restic repository in Azure Blob (the student's Azure for Students account).
# Steps: dump the database (pg_dump -Fc --create, and the roles) → refuse a dump pg_restore cannot list →
# write the manifest (row counts taken before and after the dump) → restic backup of the dumps and of
# data/storage → backup_ok (read by the freshness checks) → keep 7 daily, 4 weekly and 3 monthly snapshots →
# on Sundays, restic check of a 5 % sample. --pre-deploy tags the snapshot and skips the last two steps.
# It never prints a value from the environment file; restic gets its settings from the environment.
# Run as root, by the nightly timer (docs/runbooks/backups.md) or by hand.
set -euo pipefail
shopt -s inherit_errexit

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"
# shellcheck source=lib/backup.sh
. "$SCRIPT_DIR/lib/backup.sh"

mode=nightly
case "${1:-}" in
'') ;;
--pre-deploy) mode=pre-deploy ;;
*) die 'usage: backup.sh [--pre-deploy]' ;;
esac
[[ $# -le 1 ]] || die 'usage: backup.sh [--pre-deploy]'

backup_config
data_dir="$(env_get COUSJ_DATA_DIR)"
[[ "$data_dir" == /* && -d "$data_dir/storage" ]] || die 'COUSJ_DATA_DIR must be an absolute path with a storage folder'
mkdir -p "$COUSJ_ROOT/backups"
exec 9>"$COUSJ_ROOT/backup.lock"
flock -n 9 || die 'another backup or restore is running'
umask 077
mkdir -p "$STAGE_DIR"

log "backup ($mode): dumping the database"
counts_before="$(row_counts postgres)"
db pg_dump -U supabase_admin -d postgres -Fc --create >"$STAGE_DIR/postgres.dump.partial"
db pg_dumpall -U supabase_admin --globals-only >"$STAGE_DIR/globals.sql.partial"
toc="$(db pg_restore --list <"$STAGE_DIR/postgres.dump.partial")" || die 'the new dump does not verify'
grep -qv '^;' <<<"$toc" || die 'the new dump is empty'
counts_after="$(row_counts postgres)"
{
  echo '# cousj backup manifest (design 01 §13.2): table|lowest|highest row count seen while dumping'
  echo "taken|$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  echo "migrations|$(migrations_line postgres)"
  LC_ALL=C join -t'|' <(printf '%s\n' "$counts_before") <(printf '%s\n' "$counts_after") |
    awk -F'|' '{ lo = $2 + 0; hi = $3 + 0; if (lo > hi) { t = lo; lo = hi; hi = t } print "rows|" $1 "|" lo "|" hi }'
} >"$STAGE_DIR/manifest.txt.partial"
for file in postgres.dump globals.sql manifest.txt; do mv "$STAGE_DIR/$file.partial" "$STAGE_DIR/$file"; done

log 'backup: pushing to the repository'
restic_run -- cat config >/dev/null 2>&1 || restic_run -- init
restic_run --cap-add DAC_READ_SEARCH -v "$STAGE_DIR:/data/stage:ro" -v "$data_dir/storage:/data/storage:ro" -- \
  backup --tag "$mode" /data/stage /data/storage
date -u +%Y-%m-%dT%H:%M:%SZ >"$COUSJ_ROOT/backups/backup_ok.partial"
mv "$COUSJ_ROOT/backups/backup_ok.partial" "$COUSJ_ROOT/backups/backup_ok"

if [[ "$mode" == nightly ]]; then
  restic_run -- forget --keep-daily 7 --keep-weekly 4 --keep-monthly 3 --prune
  if [[ "$(date -u +%u)" == 7 ]]; then restic_run -- check --read-data-subset=5%; fi
fi
log 'backup: done'
