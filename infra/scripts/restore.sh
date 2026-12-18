#!/usr/bin/env bash
# restore.sh <snapshot-id|latest> [--db restore_<name> | --live] (design 01 §13.2; B17): restores the database
# dump of a restic snapshot. By default into a NEW scratch database (restore_<UTC time>, or --db's name),
# beside the live one, which it never touches. --live replaces the live database (named postgres) and needs the
# phrase `restore live <snapshot>` typed on the standard input; it first dumps the live database to
# backups/pre-restore/, then drops and recreates it from the snapshot. It stops every service but the database
# first; deploy.sh starts them again. The roles (globals.sql) and the storage
# files are restored by hand (the runbook). After a restore, replay the account deletions newer than the
# backup (01 §13.1). It never prints a value from the environment file.
set -euo pipefail
shopt -s inherit_errexit

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"
# shellcheck source=lib/backup.sh
. "$SCRIPT_DIR/lib/backup.sh"

usage='usage: restore.sh <snapshot-id|latest> [--db restore_<name> | --live]'
snapshot="${1:-}"
[[ "$snapshot" == latest || "$snapshot" =~ ^[0-9a-f]{8,64}$ ]] || die "$usage"
shift
target=''
live=0
while (($#)); do
  case "$1" in
  --db)
    target="${2:-}"
    [[ "$target" =~ $SCRATCH_RE ]] || die '--db must be restore_ followed by lower-case letters, digits or _ (the live database is never a scratch name)'
    shift 2
    ;;
  --live)
    live=1
    shift
    ;;
  *) die "$usage" ;;
  esac
done
((live == 0 || ${#target} == 0)) || die '--live and --db cannot be used together'
if ((live)); then
  log "this replaces the LIVE database with snapshot $snapshot. Type exactly: restore live $snapshot"
  read -r phrase || phrase=''
  [[ "$phrase" == "restore live $snapshot" ]] || die 'the confirmation phrase does not match: nothing was changed'
fi

backup_config
mkdir -p "$COUSJ_ROOT/backups"
exec 9>"$COUSJ_ROOT/backup.lock"
flock -n 9 || die 'another backup or restore is running'
if ((live)); then # a deploy would stop, migrate and start services under a database that is being replaced
  exec 8>"$COUSJ_ROOT/deploy.lock"
  flock -n 8 || die 'a deploy is running: nothing was changed'
fi
umask 077
stamp="$(date -u +%Y%m%d%H%M%S)"
restore_dir="$(mktemp -d "$COUSJ_ROOT/restore.XXXXXX")"
stopped=0
dropped=0
cleanup() {
  local status=$?
  trap - EXIT
  rm -rf "$restore_dir"
  if ((status != 0)) && [[ -n "$SCRATCH_CREATED" ]]; then drop_scratch "$SCRATCH_CREATED"; fi
  if ((status != 0 && stopped && !dropped)); then
    printf '%s error: the restore stopped before the live database was touched; the services are stopped: run deploy.sh with the current release to start them\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >&2
  fi
  if ((status != 0 && dropped)); then
    printf '%s error: the live database is gone or only partly restored; the services are stopped. The copy from before is backups/pre-restore/%s.dump: see the Restoring section of docs/runbooks/backups.md\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$stamp" >&2
  fi
  exit "$status"
}
trap cleanup EXIT

restore_snapshot "$snapshot" "$restore_dir"
verify_dump
if ((live)); then
  mapfile -t others < <(compose "$RELEASE" config --services | grep -vx db || true)
  ((${#others[@]} > 0)) || die 'could not list the services to stop'
  log "stopping ${#others[@]} services (everything but the database)"
  stopped=1
  compose "$RELEASE" stop "${others[@]}"
  mkdir -p "$COUSJ_ROOT/backups/pre-restore"
  safety="$COUSJ_ROOT/backups/pre-restore/$stamp.dump"
  db pg_dump -U supabase_admin -d postgres -Fc --create >"$safety.partial"
  mv "$safety.partial" "$safety"
  log "the live database is saved in backups/pre-restore/$stamp.dump; replacing it"
  pg_sql "$MAINT_DB" 'drop database postgres with (force)'
  dropped=1
  db pg_restore -U supabase_admin -d "$MAINT_DB" --create --exit-on-error <"$STAGE_RESTORED/postgres.dump"
  log 'the live database is restored: start the stack again (deploy.sh), then replay the account deletions'
else
  target="${target:-restore_$stamp}"
  restore_scratch "$target"
  log "restored into the scratch database $target (the live database is untouched); drop it when done"
fi
