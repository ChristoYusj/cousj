#!/usr/bin/env bash
# backup.sh [--pre-deploy | --restic snapshots|unlock|stats] (design 01 §13.1-§13.2; B17): a dump of the
# database and the storage files, pushed to an encrypted restic repository in Azure Blob (the student's Azure
# for Students storage account; a container SAS or the account key, no Entra object).
# Steps: dump the database (pg_dump -Fc --create, and the roles) → refuse a dump pg_restore cannot list →
# write the manifest (row counts taken before and after the dump) → restic backup of the dumps and of
# data/storage → keep 7 daily, 4 weekly and 3 monthly snapshots → on Sundays, restic check of a 5 % sample →
# backup_ok (last, so it stays old when the repository or its retention is unhealthy; the freshness checks read
# it). --pre-deploy tags the snapshot and skips retention and the check (backup_ok is still written). --restic
# runs one read-only or unlocking restic command by hand (a locked repository after a killed run: `unlock`).
# It never prints a value from the environment file; restic gets its settings from the environment.
# Run as root, by the nightly timer (docs/runbooks/backups.md) or by hand.
set -euo pipefail
shopt -s inherit_errexit

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"
# shellcheck source=lib/backup.sh
. "$SCRIPT_DIR/lib/backup.sh"

usage='usage: backup.sh [--pre-deploy | --restic snapshots|unlock|stats]'
mode=nightly
manual=''
case "${1:-}" in
'') ;;
--pre-deploy) mode=pre-deploy ;;
--restic)
  [[ $# -eq 2 && "$2" =~ ^(snapshots|unlock|stats)$ ]] || die "$usage"
  manual="$2"
  ;;
*) die "$usage" ;;
esac
[[ -n "$manual" || $# -le 1 ]] || die "$usage"

backup_config
data_dir="$(env_get COUSJ_DATA_DIR)"
[[ "$data_dir" == /* && -d "$data_dir/storage" ]] || die 'COUSJ_DATA_DIR must be an absolute path with a storage folder'
mkdir -p "$COUSJ_ROOT/backups"
exec 9>"$COUSJ_ROOT/backup.lock"
flock -n 9 || die 'another backup or restore is running'
if [[ -n "$manual" ]]; then
  restic_run -- "$manual"
  exit 0
fi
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
  # A table seen on one side only (a migration ran meanwhile) counts as 0 on the other.
  LC_ALL=C join -t'|' -a1 -a2 -e0 -o 0,1.2,2.2 <(printf '%s\n' "$counts_before") <(printf '%s\n' "$counts_after") |
    awk -F'|' '{ lo = $2 + 0; hi = $3 + 0; if (lo > hi) { t = lo; lo = hi; hi = t } print "rows|" $1 "|" lo "|" hi }'
} >"$STAGE_DIR/manifest.txt.partial"
for file in postgres.dump globals.sql manifest.txt; do mv "$STAGE_DIR/$file.partial" "$STAGE_DIR/$file"; done

log 'backup: pushing to the repository'
# restic exits 10 when the repository does not exist (0.17 and later); any other failure (a wrong password, a bad
# credential, no network) must stop here with restic's own message, not be hidden by an init.
restic_run -- cat config >/dev/null || {
  rc=$?
  [[ "$rc" -eq 10 ]] || die "restic cannot open the repository (exit $rc): check the settings and the network"
  restic_run -- init
}
restic_run --cap-add DAC_READ_SEARCH -v "$STAGE_DIR:/data/stage:ro" -v "$data_dir/storage:/data/storage:ro" -- \
  backup --tag "$mode" /data/stage /data/storage
if [[ "$mode" == nightly ]]; then
  restic_run -- forget --keep-daily 7 --keep-weekly 4 --keep-monthly 3 --prune ||
    die 'restic forget --prune failed: the backup itself is in the repository, but backup_ok is not updated'
  if [[ "$(date -u +%u)" == 7 ]]; then
    restic_run -- check --read-data-subset=5% || die 'restic check failed: the repository may be damaged'
  fi
fi
date -u +%Y-%m-%dT%H:%M:%SZ >"$COUSJ_ROOT/backups/backup_ok.partial"
mv "$COUSJ_ROOT/backups/backup_ok.partial" "$COUSJ_ROOT/backups/backup_ok"
log 'backup: done'
