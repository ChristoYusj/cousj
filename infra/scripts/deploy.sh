#!/usr/bin/env bash
# deploy.sh (design 01 §5.4.5, 09 §5.7; B16a): puts one commit of main on the staging (or production) host.
# The deploy-staging workflow reaches it over SSH as the `deploy` user, with a key that can run nothing else;
# sudo runs it as root (it reads the root-only environment file and drives Docker) with a clean environment:
#   command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty
#   (sudoers: deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh; docs/runbooks/staging-host.md)
# so the request arrives as one argument, "deploy <40-hex sha>". An administrator may run `deploy.sh <sha>`.
#
# Steps: fetch the commit and refuse it unless it is on main → preflight.sh → a pre-deploy dump → the
# database (Keycloak's own database and role, the migrations, the settings, the Vault entries, the Realtime
# tenant, pg_net closed to members) → the functions → `up -d --wait` → smoke.sh → the `current` link.
# A failed smoke test re-points the stack to the previous release and fails the run (01 §5.4.5: migrations
# are forward-only, so a rollback never needs a down-migration; a bad one is fixed forward or restored
# from the dump). It never prints a value from the environment file.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"

REPO_URL="${COUSJ_REPO_URL:-https://github.com/ChristoYusj/cousj.git}"
KEEP_RELEASES=5
KEEP_DUMPS=5

request="${SSH_ORIGINAL_COMMAND:-${1:-}}"
[[ "$request" =~ ^[0-9a-f]{40}$ ]] && request="deploy $request"
[[ "$request" =~ ^deploy\ ([0-9a-f]{40})$ ]] || die 'usage: deploy.sh <40-character commit sha>'
sha="${BASH_REMATCH[1]}"

exec 9>"$COUSJ_ROOT/deploy.lock"
flock -n 9 || die 'another deploy is running'

app_env="$(env_get APP_ENV)"
[[ "$app_env" == staging || "$app_env" == production ]] || die 'APP_ENV must be staging or production'
# The single-name layout of the PC host (01 §7.1, option c) is not built (Caddyfile.tmpl, ADR 0017).
[[ "$(env_get PUBLIC_HOST_MODE)" == subdomains ]] || die 'PUBLIC_HOST_MODE must be subdomains'

# --- 1. The release: only a commit of main, fetched by its full sha over HTTPS (the repository is public) ---
fetch_release() {
  local repo="$COUSJ_ROOT/repo.git" dir="$COUSJ_ROOT/releases/$sha"
  [[ -d "$repo" ]] || git init --quiet --bare "$repo"
  git -C "$repo" fetch --quiet --no-tags "$REPO_URL" "+refs/heads/main:refs/remotes/origin/main"
  git -C "$repo" cat-file -e "$sha^{commit}" 2>/dev/null || die "commit $sha is not on main"
  git -C "$repo" merge-base --is-ancestor "$sha" refs/remotes/origin/main || die "commit $sha is not on main"
  if [[ ! -d "$dir" ]]; then
    mkdir -p "$dir.tmp"
    git -C "$repo" archive "$sha" | tar -x -C "$dir.tmp"
    mv "$dir.tmp" "$dir"
  fi
  printf '%s' "$dir"
}

release="$(fetch_release)"
previous=''
if [[ -L "$COUSJ_ROOT/current" ]]; then previous="$(readlink -f "$COUSJ_ROOT/current")"; fi
log "deploying $sha (APP_ENV=$app_env)"

# --- 2. Preflight (B16b): refuses a forbidden profile, an empty or default value, a plain-http URL ---
[[ -x "$release/infra/scripts/preflight.sh" ]] || die 'this release has no preflight.sh: refusing to deploy'
"$release/infra/scripts/preflight.sh"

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

# --- 3. The database ---
compose "$release" up -d --wait db

if [[ -n "$previous" ]]; then
  dump="$COUSJ_ROOT/backups/pre-deploy/$(date -u +%Y%m%dT%H%M%SZ)-$sha.dump"
  compose "$release" exec -T db pg_dump -U supabase_admin -d postgres -Fc >"$dump"
  chmod 600 "$dump"
  # shellcheck disable=SC2012
  ls -1t "$COUSJ_ROOT/backups/pre-deploy/"*.dump 2>/dev/null | tail -n +$((KEEP_DUMPS + 1)) | xargs -r rm -f
  log 'pre-deploy dump written'
fi

if [[ ",$(env_get COMPOSE_PROFILES)," == *,idp-dev,* ]]; then
  # Keycloak's own database and role in the stack's Postgres (01 §8.2), made once; the password follows
  # the environment file at every deploy.
  kc_user="$(env_get KC_DB_USERNAME)"
  [[ "$kc_user" =~ ^[a-z_][a-z0-9_]{0,62}$ ]] || die 'KC_DB_USERNAME must be a plain lower-case name'
  psql_as supabase_admin -v kc_user="$kc_user" -v kc_password="$(env_get KC_DB_PASSWORD)" <<'SQL'
select format('create role %I login', :'kc_user')
  where not exists (select 1 from pg_roles where rolname = :'kc_user') \gexec
select format('alter role %I with login password %L', :'kc_user', :'kc_password') \gexec
select format('create database keycloak owner %I', :'kc_user')
  where not exists (select 1 from pg_database where datname = 'keycloak') \gexec
SQL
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
psql_as postgres -v fn_url='http://functions:9000' -v fn_secret="$(env_get INTERNAL_FUNCTIONS_SECRET)" \
  -v ban_key="$(env_get BAN_HASH_KEY)" <<'SQL'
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

# --- 4. The functions: upstream's router and ours, side by side in the runtime's folder ---
staged="$data_dir/functions.next"
rm -rf "$staged"
mkdir -p "$staged"
cp -R "$release/infra/supabase-docker/volumes/functions/main" "$staged/main"
for dir in "$release"/supabase/functions/*/; do
  name="$(basename "$dir")"
  [[ "$name" == main ]] && die 'a function named main would replace the router'
  cp -R "$dir" "$staged/$name"
done
rm -rf "$data_dir/functions.old"
mv "$data_dir/functions" "$data_dir/functions.old"
mv "$staged" "$data_dir/functions"

# --- 5. The stack, then the Realtime tenant (its row exists once Realtime has started) ---
compose "$release" build --pull=false caddy >/dev/null
compose "$release" up -d --wait --remove-orphans

tenant_users="$(env_get REALTIME_TENANT_MAX_CONCURRENT_USERS)"
[[ -z "$tenant_users" || "$tenant_users" =~ ^[0-9]{1,6}$ ]] || die 'REALTIME_TENANT_MAX_CONCURRENT_USERS must be a number'
mapfile -t limits < <(python3 - "$release/infra/realtime/tenant.json" <<'PY'
import json, sys
tenant = json.load(open(sys.argv[1]))["environments"]["staging"]["tenant"]
for key in ("max_concurrent_users", "max_events_per_second", "max_joins_per_second",
            "max_bytes_per_second", "max_channels_per_client"):
    print(int(tenant[key]))
PY
)
[[ "${#limits[@]}" -eq 5 ]] || die 'infra/realtime/tenant.json: the staging limits could not be read'
psql_as supabase_admin -v users="${tenant_users:-${limits[0]}}" -v events="${limits[1]}" \
  -v joins="${limits[2]}" -v bytes="${limits[3]}" -v channels="${limits[4]}" <<'SQL'
update _realtime.tenants set private_only = true,
  max_concurrent_users = :'users'::int, max_events_per_second = :'events'::int,
  max_joins_per_second = :'joins'::int, max_bytes_per_second = :'bytes'::int,
  max_channels_per_client = :'channels'::int
  where external_id = 'realtime-dev';
SQL
# Realtime and Auth read the tenant row and the settings when they connect.
compose "$release" restart realtime auth >/dev/null
compose "$release" up -d --wait

# --- 6. The smoke test, then the switch (or the rollback) ---
if "$release/infra/scripts/smoke.sh"; then
  ln -sfn "$release" "$COUSJ_ROOT/current.next"
  mv -T "$COUSJ_ROOT/current.next" "$COUSJ_ROOT/current"
  rm -rf "$data_dir/functions.old"
  # shellcheck disable=SC2012
  ls -1dt "$COUSJ_ROOT"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) |
    while read -r old; do [[ "$(readlink -f "$old")" == "$(readlink -f "$COUSJ_ROOT/current")" ]] || rm -rf "$old"; done
  log "deployed $sha"
  exit 0
fi

log "the smoke test failed for $sha"
if [[ -n "$previous" ]]; then
  log "rolling back to $(basename "$previous")"
  rm -rf "$data_dir/functions"
  mv "$data_dir/functions.old" "$data_dir/functions"
  compose "$previous" up -d --wait --remove-orphans || log 'the previous release did not come back healthy'
  "$previous/infra/scripts/smoke.sh" || log 'the previous release fails its smoke test too: restore the dump'
fi
exit 1
