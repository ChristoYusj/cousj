#!/usr/bin/env bash
# deploy.sh (design 01 §5.4.5, 09 §5.7; B16a): puts one commit of main on the staging (or production) host.
# The deploy-staging workflow reaches it over SSH as the `deploy` user, with a key that can run nothing else;
# sudo runs it as root (it reads the root-only environment file and drives Docker) with a clean environment:
#   command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty
#   (sudoers: deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh; docs/runbooks/staging-host.md)
# so the request arrives as one argument, "deploy <40-hex sha>". An administrator may run `deploy.sh <sha>`.
# Two more requests use the same key and the same line (B18c): "console <40-hex sha>" reads the built console as a
# plain tar archive on its standard input and puts it in the folder Caddy serves; "console-rollback" puts the
# previous console back (see install_console below).
#
# Steps: fetch the commit and refuse it unless it is on main → preflight.sh → check its host files → a pre-deploy dump → the
# database (Keycloak's own database and role, the migrations, the settings, the Vault entries, the Realtime
# tenant, pg_net closed to members) → the functions → `up -d --wait` → smoke.sh → its host files installed → the `current` link.
# Once the database is touched, any failure (a step, a refused value, the smoke test) puts the previous
# release back and fails the run; a first deploy that fails stops the stack, its data kept (01 §5.4.5:
# migrations are forward-only, so a rollback never needs a down-migration; a bad one is fixed forward or
# restored from the pre-deploy dump). It never prints a value from the environment file, and no secret
# goes on a command line: psql gets them on its standard input.
set -euo pipefail
shopt -s inherit_errexit

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"
# shellcheck source=lib/host-install.sh
. "$SCRIPT_DIR/lib/host-install.sh"

REPO_URL="${COUSJ_REPO_URL:-https://github.com/ChristoYusj/cousj.git}"
KEEP_RELEASES=5
KEEP_DUMPS=5

request="${SSH_ORIGINAL_COMMAND:-${1:-}}"
[[ "$request" =~ ^[0-9a-f]{40}$ ]] && request="deploy $request"
mode=''
sha=''
if [[ "$request" =~ ^(deploy|console)\ ([0-9a-f]{40})$ ]]; then
  mode="${BASH_REMATCH[1]}"
  sha="${BASH_REMATCH[2]}"
elif [[ "$request" == console-rollback ]]; then
  mode=console-rollback
else
  die 'usage: deploy.sh <40-character commit sha> (or "console <sha>" with the build on standard input, or "console-rollback")'
fi

exec 9>"$COUSJ_ROOT/deploy.lock"
flock -n 9 || die 'another deploy is running'

# The first read of the environment file: refuse a line that Compose could read differently from env_get.
env_lint || die 'the environment file is not in the strict subset (lines above): nothing was changed'

app_env="$(env_get APP_ENV)"
[[ "$app_env" == staging || "$app_env" == production ]] || die 'APP_ENV must be staging or production'
# The single-name layout of the PC host (01 §7.1, option c) is not built (Caddyfile.tmpl, ADR 0017).
[[ "$(env_get PUBLIC_HOST_MODE)" == subdomains ]] || die 'PUBLIC_HOST_MODE must be subdomains'

# --- The console build (B18c): the host has no Node, so the deploy-staging job builds the console and sends it here ---
# "console <sha>" reads a plain tar archive on standard input (the job runs `tar -C apps/console/dist -cf - .`)
# and puts it in $COUSJ_DATA_DIR/console, the folder Caddy serves read-only (infra/caddy/sites/console.caddy).
# The archive comes from a job that holds the deploy key, which can already deploy any commit of main, so no new
# principal is trusted; the checks below are for a mistake or a hostile archive, and every one runs before the
# live folder is touched:
#   - the commit is on main (fetch_release, as for a deploy);
#   - at most COUSJ_CONSOLE_MAX_BYTES (50 MB) are read, and the file is a plain tar (the "ustar" magic), not
#     gzip or another format that could unpack to far more;
#   - every member is a regular file or a folder with a name of plain characters (no space, quote, newline, `..`
#     or `.` component, never absolute), at most COUSJ_CONSOLE_MAX_FILES members and COUSJ_CONSOLE_MAX_UNPACKED
#     bytes in total; links, devices and pipes are refused; and index.html must be there;
#   - it is unpacked as root into a fresh folder with --no-same-owner --no-same-permissions, and the result is
#     checked again for anything that is neither a file nor a folder.
# Then the live folder's contents are copied to $COUSJ_ROOT/console-previous and replaced. Caddy mounts the
# folder itself, so the folder is never renamed (a rename would leave Caddy on the old inode): its contents change
# in place, and a failed copy puts the saved contents back. The host's own config.js (write_console_config, #494)
# stays in place, with or without a stub in the build, so the order of a deploy and a console install does not matter.
CONSOLE_MAX_BYTES="${COUSJ_CONSOLE_MAX_BYTES:-52428800}"
CONSOLE_MAX_UNPACKED="${COUSJ_CONSOLE_MAX_UNPACKED:-209715200}"
CONSOLE_MAX_FILES="${COUSJ_CONSOLE_MAX_FILES:-5000}"

# console_scan TARFILE: refuses the archive unless every member is safe (see above).
console_scan() {
  local tarfile="$1" size count=0 total=0 listing line mode bytes name part parts
  size="$(wc -c <"$tarfile")"
  ((size > 0)) || die 'the console archive is empty'
  ((size <= CONSOLE_MAX_BYTES)) || die "the console archive is over $CONSOLE_MAX_BYTES bytes"
  [[ "$(head -c 262 "$tarfile" | tail -c 5)" == ustar ]] || die 'the console archive is not a plain tar file'
  listing="$(tar -tvf "$tarfile" --quoting-style=escape)" || die 'the console archive could not be read'
  while IFS= read -r line; do
    # mode, owner/group, size, date, time, then the name exactly as listed (nothing trimmed: a space at either end is refused below)
    [[ "$line" =~ ^([^\ ]+)\ +[^\ ]+\ +([0-9]{1,15})\ +[^\ ]+\ +[^\ ]+\ (.*)$ ]] ||
      die 'the console archive listing is not readable'
    mode="${BASH_REMATCH[1]}"
    bytes="${BASH_REMATCH[2]}"
    name="${BASH_REMATCH[3]}"
    [[ "$mode" =~ ^[-d] ]] || die "the console archive holds a member that is not a file or a folder: $name"
    count=$((count + 1))
    ((count <= CONSOLE_MAX_FILES)) || die "the console archive holds more than $CONSOLE_MAX_FILES members"
    # Checked before the addition, and the size has at most 15 digits, so the sum can never wrap.
    ((bytes <= CONSOLE_MAX_UNPACKED - total)) ||
      die "the console archive unpacks to more than $CONSOLE_MAX_UNPACKED bytes"
    total=$((total + bytes))
    [[ "$name" == ./ ]] && continue
    name="${name#./}"
    [[ "$name" =~ ^[A-Za-z0-9._@+=,-]+(/[A-Za-z0-9._@+=,-]+)*/?$ ]] ||
      die "the console archive holds a name that is not plain: $name"
    IFS=/ read -ra parts <<<"$name"
    for part in "${parts[@]}"; do
      [[ "$part" != . && "$part" != .. ]] || die "the console archive holds a . or .. name: $name"
    done
  done <<<"$listing"
  ((count > 0)) || die 'the console archive is empty'
}

# console_fill SOURCE LIVE: empties LIVE and copies SOURCE's contents in (a function, since semgrep's bash parser
# refuses `if ! { ...; }`).
console_fill() {
  find "$2" -mindepth 1 -delete && cp -a "$1/." "$2/"
}

# console_swap SOURCE: the live folder's contents go to console-previous, SOURCE's contents take their place.
console_swap() {
  local src="$1" live="$data_dir/console" prev="$COUSJ_ROOT/console-previous"
  mkdir -p "$live"
  rm -rf "$prev.new"
  mkdir -p "$prev.new"
  cp -a "$live/." "$prev.new/" || die 'the live console could not be saved: nothing was changed'
  if [[ -f "$live/config.js" ]]; then cp -f "$live/config.js" "$src/config.js"; fi
  if ! console_fill "$src" "$live"; then
    find "$live" -mindepth 1 -delete || true
    if cp -a "$prev.new/." "$live/"; then
      rm -rf "$prev.new"
      die 'the console could not be installed; the previous one is back'
    fi
    # The saved copy stays in console-previous.new for a hand copy.
    die "the console could not be installed and the previous one could not be put back: copy $prev.new/. to $live/ by hand"
  fi
  rm -rf "$prev"
  mv -T "$prev.new" "$prev"
}

install_console() {
  local incoming="$COUSJ_ROOT/console-incoming" tarfile="$COUSJ_ROOT/console-incoming.tar"
  rm -rf "$incoming" "$tarfile"
  # One byte more than the cap is enough to see it is over; the rest of the input is never read.
  (umask 077 && head -c $((CONSOLE_MAX_BYTES + 1)) >"$tarfile") || die 'the console archive could not be read'
  console_scan "$tarfile"
  mkdir -m 700 "$incoming"
  tar -xf "$tarfile" -C "$incoming" --no-same-owner --no-same-permissions || {
    rm -rf "$incoming" "$tarfile"
    die 'the console archive could not be unpacked'
  }
  rm -f "$tarfile"
  if [[ -n "$(find "$incoming" ! -type f ! -type d -print -quit)" ]]; then
    rm -rf "$incoming"
    die 'the unpacked console holds something that is not a file or a folder'
  fi
  [[ -f "$incoming/index.html" ]] || {
    rm -rf "$incoming"
    die 'the console archive has no index.html'
  }
  chmod -R u+rwX,go+rX,go-w "$incoming"
  console_swap "$incoming"
  rm -rf "$incoming"
  log "console of $sha installed"
}

rollback_console() {
  local prev="$COUSJ_ROOT/console-previous"
  [[ -f "$prev/index.html" ]] || die 'no earlier console to go back to'
  console_swap "$prev"
  log 'the previous console is back (a second console-rollback goes forward again)'
}

# --- 1. The release: only a commit of main, fetched by its full sha over HTTPS (the repository is public) ---
fetch_release() {
  local repo="$COUSJ_ROOT/repo.git" dir="$COUSJ_ROOT/releases/$sha"
  [[ -d "$repo" ]] || git init --quiet --bare "$repo"
  git -C "$repo" fetch --quiet --no-tags "$REPO_URL" "+refs/heads/main:refs/remotes/origin/main" ||
    die 'could not fetch main'
  git -C "$repo" cat-file -e "$sha^{commit}" 2>/dev/null || die "commit $sha is not on main"
  git -C "$repo" merge-base --is-ancestor "$sha" refs/remotes/origin/main || die "commit $sha is not on main"
  if [[ ! -d "$dir" ]]; then
    rm -rf "$dir.tmp"
    mkdir -p "$dir.tmp"
    git -C "$repo" archive "$sha" | tar -x -C "$dir.tmp" || die "could not unpack $sha"
    mv "$dir.tmp" "$dir"
  fi
  printf '%s' "$dir"
}

case "$mode" in
  console | console-rollback)
    data_dir="$(env_get COUSJ_DATA_DIR)"
    [[ "$data_dir" == /* ]] || die 'COUSJ_DATA_DIR must be an absolute path'
    ;;&
  console)
    fetch_release >/dev/null
    install_console
    exit 0
    ;;
  console-rollback)
    rollback_console
    exit 0
    ;;
esac

release="$(fetch_release)"
# Compose's !override and !reset merge tags (docker-compose.cousj.yml) need Compose 2.24.4 or later: an
# older one would merge upstream's public ports back in (the 2.24.4 floor is UNVERIFIED: no release note
# found; this VM's Compose 5.7.1 renders the stack).
compose_version="$(docker compose version --short)" || die 'docker compose is not installed'
[[ "$(printf '%s\n' 2.24.4 "${compose_version#v}" | sort -V | head -n 1)" == 2.24.4 ]] ||
  die 'docker compose 2.24.4 or later is needed (the !override and !reset merge tags)'

previous=''
if [[ -L "$COUSJ_ROOT/current" ]]; then previous="$(readlink -f "$COUSJ_ROOT/current")"; fi
log "deploying $sha (APP_ENV=$app_env)"

# --- 2. Preflight (B16b): refuses a forbidden profile, an empty or default value, a plain-http URL ---
[[ -x "$release/infra/scripts/preflight.sh" ]] || die 'this release has no preflight.sh: refusing to deploy'
"$release/infra/scripts/preflight.sh"
# The release's own host scripts and timers are checked now and installed after its smoke test (B16b): a
# file outside the allowlists, a link or a syntax error refuses the deploy before anything changes.
host_stage "$release"

data_dir="$(env_get COUSJ_DATA_DIR)"
[[ "$data_dir" == /* ]] || die 'COUSJ_DATA_DIR must be an absolute path'
mkdir -p "$data_dir"/{db,storage,functions,snippets,caddy,caddy-config,console,tiles,www} \
  "$COUSJ_ROOT/backups/pre-deploy"

# psql inside the database container, as the given role; extra arguments are psql's (-v name=value...).
psql_as() {
  local role="$1"
  shift
  compose "$release" exec -T db psql -X -q -v ON_ERROR_STOP=1 -U "$role" -d postgres "$@"
}

# secret_sets PSQL_VAR ENV_NAME VALUE ...: psql \set lines for secret values, written into psql's standard input
# so no value shows on a command line (`ps`, `docker top`). Each value must be plain base64 or hex text,
# which gen-secrets.sh prints, so it cannot end the quotes it sits in.
secret_sets() {
  # A shell function's arguments stay inside this bash process: no command line shows them.
  while (($# >= 3)); do
    [[ "$3" =~ ^[A-Za-z0-9._~+/=-]+$ ]] || die "$2 must hold letters, digits and ._~+/=- only"
    printf '\\set %s %s\n' "$1" "'$3'"
    shift 3
  done
}

# stage_functions RELEASE: upstream's router and that release's functions, side by side in the runtime's
# folder. The rollback stages the previous release's own files, never a leftover of an earlier run.
stage_functions() {
  local from="$1" staged="$data_dir/functions.next" dir name
  rm -rf "$staged"
  mkdir -p "$staged"
  cp -R "$from/infra/supabase-docker/volumes/functions/main" "$staged/main"
  for dir in "$from"/supabase/functions/*/; do
    [[ -d "$dir" ]] || continue
    name="$(basename "$dir")"
    [[ "$name" == main ]] && die 'a function named main would replace the router'
    cp -R "$dir" "$staged/$name"
  done
  rm -rf "$data_dir/functions.old"
  if [[ -d "$data_dir/functions" ]]; then mv "$data_dir/functions" "$data_dir/functions.old"; fi
  mv "$staged" "$data_dir/functions"
  rm -rf "$data_dir/functions.old"
}

# From here on, a failure of any kind rolls back (the EXIT trap; `die` and a failed command alike).
on_exit() {
  local status=$?
  [[ "$status" -eq 0 ]] && return 0
  trap - EXIT
  set +e
  log "the deploy of $sha failed"
  host_restore || log 'the previous host scripts and timers could not all be restored'
  if [[ -n "$previous" ]]; then
    log "rolling back to $(basename "$previous")"
    stage_functions "$previous" || log 'the previous functions could not be staged'
    compose "$previous" build --pull=false caddy >/dev/null || log 'the previous Caddy image did not build'
    compose "$previous" up -d --wait --remove-orphans || log 'the previous release did not come back healthy'
    compose "$previous" restart functions >/dev/null || log 'the functions runtime did not restart'
    "$previous/infra/scripts/smoke.sh" || log 'the previous release fails its smoke test too: restore the dump'
  else
    log 'no previous release: the stack is stopped, its data kept'
    compose "$release" down || log 'the stack did not stop'
  fi
  exit 1
}
trap on_exit EXIT

# --- 3. The database ---
# A dump before every deploy, the first one included (a first deploy that failed may have left data). It
# is taken through the running release, before the new one can change the database container.
dumper="${previous:-$release}"
compose "$dumper" up -d --wait db
dump="$COUSJ_ROOT/backups/pre-deploy/$(date -u +%Y%m%dT%H%M%SZ)-$sha.dump"
(
  umask 077
  compose "$dumper" exec -T db pg_dump -U supabase_admin -d postgres -Fc >"$dump.partial"
)
mv "$dump.partial" "$dump"
compose "$release" up -d --wait db
# shellcheck disable=SC2012
ls -1t "$COUSJ_ROOT/backups/pre-deploy/"*.dump 2>/dev/null | tail -n +$((KEEP_DUMPS + 1)) | xargs -r rm -f
log 'pre-deploy dump written'

if [[ ",$(env_get COMPOSE_PROFILES)," == *,idp-dev,* ]]; then
  # Keycloak's own database and role in the stack's Postgres (01 §8.2), made once; the password follows
  # the environment file at every deploy.
  kc_user="$(env_get KC_DB_USERNAME)"
  [[ "$kc_user" =~ ^[a-z_][a-z0-9_]{0,62}$ ]] || die 'KC_DB_USERNAME must be a plain lower-case name'
  kc_sets="$(secret_sets kc_password KC_DB_PASSWORD "$(env_get KC_DB_PASSWORD)")"
  {
    printf '%s\n' "$kc_sets"
    # A failed statement is never logged with its text, which would hold the password.
    cat <<'SQL'
set log_min_error_statement = panic;
set log_statement = none;
select format('create role %I login', :'kc_user')
  where not exists (select 1 from pg_roles where rolname = :'kc_user') \gexec
select format('alter role %I with login password %L', :'kc_user', :'kc_password') \gexec
select format('create database keycloak owner %I', :'kc_user')
  where not exists (select 1 from pg_database where datname = 'keycloak') \gexec
SQL
  } | psql_as supabase_admin -v kc_user="$kc_user"
fi

# The migrations, in version order, each in its own transaction with its row in the CLI's own table, so
# the Supabase CLI reads the same history (01 §5.4.5; ADR 0017 says why not `supabase db push` here).
psql_as postgres <<'SQL'
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (
  version text primary key, statements text[], name text
);
SQL
applied="$(psql_as postgres -At -c 'select version from supabase_migrations.schema_migrations')"
for file in "$release"/supabase/migrations/*.sql; do
  base="$(basename "$file" .sql)"
  version="${base%%_*}"
  name="${base#*_}"
  [[ "$version" =~ ^[0-9]{14}$ && "$name" =~ ^[a-z0-9_]+$ ]] || die "migration $base: not <14 digits>_<slug>"
  if grep -qx "$version" <<<"$applied"; then continue; fi
  log "migration $base"
  # The two variables are set after the file, so psql never substitutes anything inside the migration.
  {
    cat "$file"
    printf '\n\\set version %s\n\\set name %s\n' "$version" "$name"
    printf "insert into supabase_migrations.schema_migrations (version, name) values (:'version', :'name');\n"
  } | psql_as postgres --single-transaction -f -
done

# The settings the auth hooks and the environment checks read (01 §6.1); only a superuser may set them.
# Each value is checked against its shape, then passed as a psql variable (quoted by psql, never spliced).
providers="$(env_get AUTH_ALLOWED_PROVIDERS)"
tids="$(env_get AUTH_ALLOWED_TIDS)"
domains="$(env_get AUTH_ALLOWED_EMAIL_DOMAINS)"
[[ "$providers" =~ ^(keycloak|azure)(,(keycloak|azure))*$ ]] || die 'AUTH_ALLOWED_PROVIDERS: keycloak and azure only'
[[ "$tids" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(,[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})*$ ]] ||
  die 'AUTH_ALLOWED_TIDS: lower-case tenant GUIDs only'
[[ "$domains" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+(,[a-z0-9-]+(\.[a-z0-9-]+)+)*$ ]] ||
  die 'AUTH_ALLOWED_EMAIL_DOMAINS: lower-case domain names only'
[[ "$(env_get AUTH_PROVIDER)" =~ ^(keycloak|azure)$ ]] || die 'AUTH_PROVIDER must be keycloak or azure'
psql_as supabase_admin -v app_env="$app_env" -v providers="$providers" -v tids="$tids" \
  -v domains="$domains" <<'SQL'
alter database postgres set app.env = :'app_env';
alter database postgres set app.auth_allowed_providers = :'providers';
alter database postgres set app.auth_allowed_tids = :'tids';
alter database postgres set app.auth_allowed_email_domains = :'domains';
SQL

# The Vault entries Postgres needs (01 §6.3; 08 §13.3): the internal functions' address and secret for
# pg_net callers, and the ban-hash key. Created once, updated when the environment file changes.
vault_sets="$(secret_sets fn_secret INTERNAL_FUNCTIONS_SECRET "$(env_get INTERNAL_FUNCTIONS_SECRET)" \
  ban_key BAN_HASH_KEY "$(env_get BAN_HASH_KEY)")"
{
  printf '%s\n' "$vault_sets"
  cat <<'SQL'
set log_min_error_statement = panic;
set log_statement = none;
create temporary table wanted (name text primary key, secret text not null);
insert into wanted values
  ('internal_functions_url', :'fn_url'),
  ('internal_functions_secret', :'fn_secret'),
  ('ban_hash_key', :'ban_key');
select vault.update_secret(s.id, w.secret) from wanted w join vault.decrypted_secrets s using (name)
  where s.decrypted_secret is distinct from w.secret;
select vault.create_secret(w.secret, w.name) from wanted w
  where not exists (select 1 from vault.secrets s where s.name = w.name);
SQL
} | psql_as supabase_admin -v fn_url='http://functions:9000'

# pg_net closed to members (08 §23 P1.7; B13a review round 2): its worker reaches its two tables through
# PUBLIC, so the pg_net.username role is granted them first, then PUBLIC, anon and authenticated lose them.
psql_as supabase_admin <<'SQL'
do $$
declare
  worker text := coalesce(nullif(current_setting('pg_net.username', true), ''), 'postgres');
begin
  execute format('grant select, insert, update, delete on net.http_request_queue, net._http_response to %I',
    worker);
  revoke usage on schema net from public, anon, authenticated;
  revoke execute on all functions in schema net from public, anon, authenticated;
  revoke all on net.http_request_queue, net._http_response from public, anon, authenticated;
end $$;
SQL

# --- 4. The functions ---
stage_functions "$release"

# --- 5. The stack, then the Realtime tenant (its row exists once Realtime has started) ---
compose "$release" build --pull=false caddy >/dev/null
compose "$release" up -d --wait --remove-orphans

tenant_users="$(env_get REALTIME_TENANT_MAX_CONCURRENT_USERS)"
[[ -z "$tenant_users" || "$tenant_users" =~ ^[0-9]{1,6}$ ]] || die 'REALTIME_TENANT_MAX_CONCURRENT_USERS must be a number'
tenant_env=staging
[[ "$app_env" == production ]] && tenant_env=production-pilot
mapfile -t limits < <(python3 -I - "$release/infra/realtime/tenant.json" "$tenant_env" <<'PY'
import json, sys
tenant = json.load(open(sys.argv[1]))["environments"][sys.argv[2]]["tenant"]
for key in ("max_concurrent_users", "max_events_per_second", "max_joins_per_second",
            "max_bytes_per_second", "max_channels_per_client"):
    print(int(tenant[key]))
PY
)
[[ "${#limits[@]}" -eq 5 ]] || die "infra/realtime/tenant.json: the $tenant_env limits could not be read"
psql_as supabase_admin -v users="${tenant_users:-${limits[0]}}" -v events="${limits[1]}" \
  -v joins="${limits[2]}" -v bytes="${limits[3]}" -v channels="${limits[4]}" <<'SQL'
update _realtime.tenants set private_only = true,
  max_concurrent_users = :'users'::int, max_events_per_second = :'events'::int,
  max_joins_per_second = :'joins'::int, max_bytes_per_second = :'bytes'::int,
  max_channels_per_client = :'channels'::int
  where external_id = 'realtime-dev';
do $$
begin
  if not exists (select 1 from _realtime.tenants where external_id = 'realtime-dev' and private_only) then
    raise exception 'the Realtime tenant realtime-dev is missing';
  end if;
end $$;
SQL
# Realtime and Auth read the tenant row and the settings when they connect; the functions runtime mounts
# its folder by path when it starts, so it sees the staged folder only after a restart.
compose "$release" restart realtime auth functions >/dev/null
compose "$release" up -d --wait

# --- 6. The smoke test, then the switch (a failure rolls back through the EXIT trap) ---
"$release/infra/scripts/smoke.sh" || die "the smoke test failed for $sha"
host_install
ln -sfn "$release" "$COUSJ_ROOT/current.next"
mv -T "$COUSJ_ROOT/current.next" "$COUSJ_ROOT/current"
trap - EXIT
host_prune || log 'old host script folders were not all pruned'
# shellcheck disable=SC2012
ls -1dt "$COUSJ_ROOT"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) |
  while read -r old; do [[ "$(readlink -f "$old")" == "$(readlink -f "$COUSJ_ROOT/current")" ]] || rm -rf "$old"; done ||
  log 'old releases were not all pruned'
log "deployed $sha"
