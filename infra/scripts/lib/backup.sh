#!/usr/bin/env bash
# lib/backup.sh (design 01 §13; B17): what backup.sh (and, in part 2, restore.sh and restore-drill.sh) share. Sourced after
# lib/common.sh, never run. restic runs as a container pinned by digest in infra/compose/images.lock. Its
# four settings are read with env_get, held in shell variables and handed to the container through the
# process environment (`-e NAME` with no value), so no secret is ever on a command line or in a message.
# shellcheck disable=SC2034 # the names below are read by the scripts that source this file

RELEASE="$(cd "$SCRIPT_DIR/../.." && pwd)"
STAGE_DIR="$COUSJ_ROOT/backups/staging" # the dumps restic pushes off the host (01 §5.4.2, §13)
RESTIC_HOSTNAME=cousj-staging           # fixed: a random container name would split the snapshot groups

# backup_config: reads and checks the four settings and the pinned image; names the variable, never a value.
backup_config() {
  if declare -F env_lint >/dev/null; then env_lint; fi
  B_REPO="$(env_get RESTIC_REPOSITORY)"
  B_PASSWORD="$(env_get RESTIC_PASSWORD)"
  B_ACCOUNT="$(env_get AZURE_ACCOUNT_NAME)"
  B_KEY="$(env_get AZURE_ACCOUNT_KEY)"
  [[ "$B_REPO" =~ ^azure:[a-z0-9][a-z0-9-]{1,61}[a-z0-9]:/[A-Za-z0-9._/-]*$ ]] ||
    die 'RESTIC_REPOSITORY must look like azure:<container>:/<path>'
  [[ "$B_PASSWORD" =~ ^[A-Za-z0-9._~+/=-]{20,}$ ]] ||
    die 'RESTIC_PASSWORD must be 20 or more letters, digits or ._~+/=-'
  [[ "$B_ACCOUNT" =~ ^[a-z0-9]{3,24}$ ]] || die 'AZURE_ACCOUNT_NAME must be 3 to 24 lower-case letters or digits'
  [[ "$B_KEY" =~ ^[A-Za-z0-9+/]{40,}={0,2}$ ]] || die 'AZURE_ACCOUNT_KEY must be the storage account key (base64)'
  B_IMAGE="$(grep -E '^restic/restic:[0-9.]+@sha256:[0-9a-f]{64}$' "$RELEASE/infra/compose/images.lock" | head -n 1 || true)"
  [[ -n "$B_IMAGE" ]] || die 'infra/compose/images.lock pins no restic image'
}

# restic_run [DOCKER OPTIONS...] -- RESTIC ARGUMENTS...
restic_run() {
  local opts=()
  while [[ "$1" != -- ]]; do
    opts+=("$1")
    shift
  done
  shift
  mkdir -p "$COUSJ_ROOT/restic-cache"
  RESTIC_REPOSITORY="$B_REPO" RESTIC_PASSWORD="$B_PASSWORD" AZURE_ACCOUNT_NAME="$B_ACCOUNT" AZURE_ACCOUNT_KEY="$B_KEY" \
    docker run --rm --hostname "$RESTIC_HOSTNAME" --security-opt no-new-privileges --cap-drop ALL \
    --read-only --tmpfs /tmp -v "$COUSJ_ROOT/restic-cache:/cache" -e RESTIC_CACHE_DIR=/cache \
    -e RESTIC_REPOSITORY -e RESTIC_PASSWORD -e AZURE_ACCOUNT_NAME -e AZURE_ACCOUNT_KEY \
    "${opts[@]}" "$B_IMAGE" "$@"
}

# The database container, and SQL in it as supabase_admin (a superuser, like deploy.sh's dump).
db() { compose "$RELEASE" exec -T db "$@"; }
pg_sql() { db psql -X -At -v ON_ERROR_STOP=1 -U supabase_admin -d "$1" -c "$2"; }

# row_counts DB: "schema.table|rows" for our tables and the Auth and Storage ones, sorted bytewise.
row_counts() {
  pg_sql "$1" "select format('%I.%I', table_schema, table_name) || '|' || (xpath('/row/c/text()',
    query_to_xml(format('select count(*) as c from %I.%I', table_schema, table_name), false, true, '')))[1]::text
    from information_schema.tables where table_type = 'BASE TABLE'
    and table_schema in ('public', 'private', 'svc', 'auth', 'storage')" | LC_ALL=C sort
}

# migrations_line DB: "<applied migrations>|<newest version>", or "0|" before the first deploy.
migrations_line() {
  if [[ "$(pg_sql "$1" "select to_regclass('supabase_migrations.schema_migrations') is not null")" != t ]]; then
    echo '0|'
    return 0
  fi
  pg_sql "$1" "select count(*) || '|' || coalesce(max(version), '') from supabase_migrations.schema_migrations"
}
