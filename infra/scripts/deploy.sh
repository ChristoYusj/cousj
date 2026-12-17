#!/usr/bin/env bash
# deploy.sh (design 01 §5.4.5, 09 §5.7; B16a): puts one commit of main on the staging (or production) host.
# The deploy-staging workflow reaches it over SSH as the `deploy` user, with a key that can run nothing else;
# sudo runs it as root (it reads the root-only environment file and drives Docker) with a clean environment:
#   command="sudo -n /opt/cousj/bin/deploy.sh \"$SSH_ORIGINAL_COMMAND\"",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty
#   (sudoers: deploy ALL=(root) NOPASSWD: /opt/cousj/bin/deploy.sh; docs/runbooks/staging-host.md)
# so the request arrives as one argument, "deploy <40-hex sha>" (or "push-test <persona> <run id>", below). An
# administrator may run `deploy.sh <sha>`.
#
# Steps: fetch the commit and refuse it unless it is on main → preflight.sh → a pre-deploy dump → the
# database (Keycloak's own database and role, the migrations, the settings, the Vault entries, the Realtime
# tenant, pg_net closed to members) → the functions → `up -d --wait` → smoke.sh → the `current` link.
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

REPO_URL="${COUSJ_REPO_URL:-https://github.com/ChristoYusj/cousj.git}"
KEEP_RELEASES=5
KEEP_DUMPS=5

# push-test (B13c): the one other request the forced command allows. It queues one `request.created` event
# for one of a fixed list of fictitious personas (the Keycloak `sub` of packages/test-fixtures/personas.json), so the
# student's phone, signed in as that persona, gets one test push. The list is here, never taken from the request, and
# the request holds no SQL: the SQL below is fixed text, and the persona and the run reach psql as variables.
declare -A PUSH_TEST_PERSONAS=(
  [karim.haddad]='5b000000-0000-4000-8000-000000000001'
  [maya.khoury]='5b000000-0000-4000-8000-000000000002'
  [jad.tannous]='5b000000-0000-4000-8000-000000000003'
  [rana.nassar]='5b000000-0000-4000-8000-000000000004'
)

# push_test PERSONA RUN: RUN is "<GitHub run id>-<attempt>", the dedupe key of the event (one push per run).
push_test() {
  local persona="$1" run="$2" sub current uid tokens
  sub="${PUSH_TEST_PERSONAS[$persona]:-}"
  [[ -n "$sub" ]] || die "push-test: unknown persona (allowed: $(printf '%s\n' "${!PUSH_TEST_PERSONAS[@]}" | sort | paste -sd' '))"
  [[ "$(env_get APP_ENV)" == staging ]] || die 'push-test runs on staging only'
  [[ -L "$COUSJ_ROOT/current" ]] || die 'push-test: no release is deployed yet'
  current="$(readlink -f "$COUSJ_ROOT/current")"
  exec 9>"$COUSJ_ROOT/deploy.lock"
  flock -n 9 || die 'another deploy is running'
  psql_in() { compose "$current" exec -T db psql -X -q -At -v ON_ERROR_STOP=1 -U supabase_admin -d postgres "$@"; }

  uid="$(psql_in -v sub="$sub" <<'SQL'
select user_id from auth.identities where provider = 'keycloak' and provider_id = :'sub';
SQL
  )"
  [[ "$uid" =~ ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$ ]] ||
    die "push-test: $persona has not signed in on staging yet (sign in as that persona on the phone first)"
  tokens="$(psql_in -v uid="$uid" <<'SQL'
select count(*) from public.push_tokens where user_id = :'uid'::uuid;
SQL
  )"
  [[ "$tokens" =~ ^[1-9][0-9]*$ ]] ||
    die "push-test: $persona has no push token (allow notifications in the app on the phone, then run it again)"
  psql_in -v uid="$uid" -v key="push-test:$run" <<'SQL'
select private.emit('request.created', :'uid'::uuid, '{}'::jsonb, :'key', now());
SQL
  log "push-test: queued one request.created for $persona (run $run)"
}

request="${SSH_ORIGINAL_COMMAND:-${1:-}}"
[[ "$request" =~ ^[0-9a-f]{40}$ ]] && request="deploy $request"
if [[ "$request" =~ ^push-test\ ([a-z]+\.[a-z]+)\ ([0-9]{1,20}-[0-9]{1,3})$ ]]; then
  push_test "${BASH_REMATCH[1]}" "${BASH_REMATCH[2]}"
  exit 0
fi
[[ "$request" =~ ^deploy\ ([0-9a-f]{40})$ ]] ||
  die 'usage: deploy.sh <40-character commit sha>, or push-test <persona> <run id>-<attempt>'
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
mapfile -t limits < <(python3 - "$release/infra/realtime/tenant.json" "$tenant_env" <<'PY'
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
ln -sfn "$release" "$COUSJ_ROOT/current.next"
mv -T "$COUSJ_ROOT/current.next" "$COUSJ_ROOT/current"
trap - EXIT
# shellcheck disable=SC2012
ls -1dt "$COUSJ_ROOT"/releases/*/ | tail -n +$((KEEP_RELEASES + 1)) |
  while read -r old; do [[ "$(readlink -f "$old")" == "$(readlink -f "$COUSJ_ROOT/current")" ]] || rm -rf "$old"; done ||
  log 'old releases were not all pruned'
log "deployed $sha"
