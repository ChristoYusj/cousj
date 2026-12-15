#!/usr/bin/env bash
# preflight.sh (design 01 §5.4.4; B16a): refuses to start the stack on a host whose environment file is
# unsafe or incomplete. deploy.sh runs it before anything changes. It fails when:
# - APP_ENV is not staging or production, or production turns on idp-dev, mockwallet or waf, serves the idp
#   site, signs in with anything but USJ's Entra (azure), or skips TLS on a URL;
# - a required variable is empty (the profile's own ones too), or a secret still holds an upstream or local
#   default value (compared by SHA-256, so no default secret is written here);
# - SUPABASE_PUBLIC_URL, API_EXTERNAL_URL or SITE_URL is not https://, or the hostnames do not follow
#   PUBLIC_BASE_DOMAIN (01 §7.1), or TRUSTED_PROXY_CIDRS trusts everyone (01 §7.2);
# - the AI assistant of Studio has a key (01 §5.4.3);
# - the sign-in settings leave 08 §5.1 and §5.3 (B16a part 5, the host half of the config check): GoTrue's
#   providers and the hooks' AUTH_ALLOWED_PROVIDERS disagree; staging allows USJ's tenant or a domain that no
#   enabled provider owns (Keycloak's demo domains, the Entra test directory's onmicrosoft.com one), so two
#   providers could share one; production allows anything but USJ's tenant and domains; the redirect list
#   holds another environment's app scheme or a wildcard; the token lifetime or session time-box differs.
# The last-backup age check arrives with the backups (B17). No value is ever printed.
set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"

findings=()
refuse() { findings+=("$1"); }

app_env="$(env_get APP_ENV)"
profiles=",$(env_get COMPOSE_PROFILES),"
domain="$(env_get PUBLIC_BASE_DOMAIN)"
on() { [[ "$profiles" == *",$1,"* ]]; }

[[ "$app_env" == staging || "$app_env" == production ]] || refuse 'APP_ENV must be staging or production'
[[ "$domain" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || refuse 'PUBLIC_BASE_DOMAIN must be a lower-case host name'
[[ "$(env_get PUBLIC_HOST_MODE)" == subdomains ]] || refuse 'PUBLIC_HOST_MODE must be subdomains (single is not built)'
on core || refuse 'COMPOSE_PROFILES must include core'

if [[ "$app_env" == production ]]; then
  for profile in idp-dev mockwallet waf; do
    on "$profile" && refuse "production must not run the $profile profile"
  done
  [[ "$(env_get CADDY_IDP_SITE)" == off ]] || refuse 'production must not serve the idp site (CADDY_IDP_SITE=off)'
  [[ "$(env_get AUTH_PROVIDER)" == azure ]] || refuse 'production signs in with azure only (AUTH_PROVIDER)'
  [[ "$(env_get AUTH_ALLOWED_PROVIDERS)" == azure ]] || refuse 'production allows azure only (AUTH_ALLOWED_PROVIDERS)'
  [[ "$(env_get KEYCLOAK_ENABLED)" != true ]] || refuse 'production must not enable Keycloak'
fi

# The idp site goes with the idp-dev profile: one without the other is a misconfiguration.
if on idp-dev; then
  [[ "$(env_get CADDY_IDP_SITE)" == on ]] || refuse 'the idp-dev profile needs CADDY_IDP_SITE=on'
else
  [[ "$(env_get CADDY_IDP_SITE)" == off ]] || refuse 'CADDY_IDP_SITE=on needs the idp-dev profile'
fi

required=(
  POSTGRES_PASSWORD JWT_SECRET ANON_KEY SERVICE_ROLE_KEY SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY
  JWT_KEYS JWT_JWKS ANON_KEY_ASYMMETRIC SERVICE_ROLE_KEY_ASYMMETRIC DASHBOARD_USERNAME DASHBOARD_PASSWORD
  SECRET_KEY_BASE REALTIME_DB_ENC_KEY VAULT_ENC_KEY PG_META_CRYPTO_KEY SUPABASE_PUBLIC_URL API_EXTERNAL_URL
  SITE_URL POSTGRES_HOST POSTGRES_DB POSTGRES_PORT JWT_EXPIRY PGRST_DB_SCHEMAS STORAGE_TENANT_ID REGION
  GLOBAL_S3_BUCKET COUSJ_DATA_DIR ACME_EMAIL AUTH_PROVIDER AUTH_ALLOWED_PROVIDERS AUTH_ALLOWED_TIDS
  AUTH_ALLOWED_EMAIL_DOMAINS GOTRUE_SESSIONS_TIMEBOX INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY OPS_HEALTH_TOKEN
  EDGE_RATE_AUTH_PER_MIN EDGE_RATE_REALTIME_PER_MIN EDGE_RATE_API_PER_MIN
)
on pooler && required+=(POOLER_PROXY_PORT_TRANSACTION POOLER_TENANT_ID POOLER_DEFAULT_POOL_SIZE
  POOLER_MAX_CLIENT_CONN POOLER_DB_POOL_SIZE)
on idp-dev && required+=(KEYCLOAK_CLIENT_ID KEYCLOAK_SECRET KEYCLOAK_ISSUER_URL KC_DB_URL KC_DB_USERNAME
  KC_DB_PASSWORD KC_BOOTSTRAP_ADMIN_USERNAME KC_BOOTSTRAP_ADMIN_PASSWORD)
[[ "$(env_get AUTH_PROVIDER)" == azure ]] && required+=(AZURE_CLIENT_ID AZURE_SECRET AZURE_TENANT_URL)
for name in "${required[@]}"; do
  [[ -n "$(env_get "$name")" ]] || refuse "$name is empty"
done

# Upstream's example values and the local stack's Keycloak secret, by SHA-256 (never the values here).
declare -A DEFAULTS=(
  [53d3eb3d9500cdcdbbe39c030eb2959438bcc459d5de9380db2a3c85b5de5360]=POSTGRES_PASSWORD
  [1453cea2dc3799e9026e42b3e465e455256d5a149582e4c5b92d4c8d604731a2]=JWT_SECRET
  [fc6a5e9ae75f9160dacd38844789d90a04c85c29c3c95c8c8c6e9da3f58c2365]=ANON_KEY
  [2359b281e1fa0ec38bb10316e2b0e3a7b960fe5d271ee75a4735ff1b313a222c]=SERVICE_ROLE_KEY
  [80d1c192cf2210c5282179cc9989f4be2e9b24605daabe1bc7da10fd9ed842ed]=DASHBOARD_PASSWORD
  [52f004438faf780274c9c95f79d1cf39d2355fbcf035899fc0242b1437f30df3]=SECRET_KEY_BASE
  [9fa03fc1cd78ff85aec9f901f9383bf5c3dfbee93c7da7d5b9f526898a9d7a84]=REALTIME_DB_ENC_KEY
  [0a53c0992edae8ceb04c7a32ee47b49ad0b229c17b073e8c24683111c843d45e]=VAULT_ENC_KEY
  [627507f04b33fb434001b83fa1d73b39c7d9a88f2b9a3aec652527a7f0ea571a]=PG_META_CRYPTO_KEY
  [4feb5df17e31da658971467f079e9dfa946712c0281386fe631830bdfa1e7332]=LOGFLARE_PUBLIC_ACCESS_TOKEN
  [272b1f97285638be545049c9d56ed0c07b252faf0d47867068482d2b2374a2a9]=LOGFLARE_PRIVATE_ACCESS_TOKEN
  [b0f3a96ded759f6c5f13d27881ffcbfd7821fd6bb5858b0ab819e7a187e46452]=S3_PROTOCOL_ACCESS_KEY_ID
  [7f59edafa4d502ca0156b8fddf28394634d77b1843838b5783a7c9c95fcbd32f]=S3_PROTOCOL_ACCESS_KEY_SECRET
  [390d4757bf1b75e305984c99cdedfb1e7c201a2d143a53cfbc35075fa5f9a56f]=MINIO_ROOT_PASSWORD
  [b55878f7048a8d4572c1a51eb58a3806079b973531d68587b4fee929594233b1]=POOLER_TENANT_ID
  [34f201a38cd8450a191f016688d5649f25a541ec87ec36b783fabf1c081c1a87]=KEYCLOAK_SECRET
)
secret_names=(POSTGRES_PASSWORD JWT_SECRET ANON_KEY SERVICE_ROLE_KEY SUPABASE_PUBLISHABLE_KEY SUPABASE_SECRET_KEY
  DASHBOARD_PASSWORD SECRET_KEY_BASE REALTIME_DB_ENC_KEY VAULT_ENC_KEY PG_META_CRYPTO_KEY
  LOGFLARE_PUBLIC_ACCESS_TOKEN LOGFLARE_PRIVATE_ACCESS_TOKEN S3_PROTOCOL_ACCESS_KEY_ID
  S3_PROTOCOL_ACCESS_KEY_SECRET MINIO_ROOT_PASSWORD POOLER_TENANT_ID KEYCLOAK_SECRET KC_DB_PASSWORD
  KC_BOOTSTRAP_ADMIN_PASSWORD INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY OPS_HEALTH_TOKEN)
for name in "${secret_names[@]}"; do
  value="$(env_get "$name")"
  [[ -z "$value" ]] && continue
  hash="$(printf '%s' "$value" | sha256sum | cut -c1-64)"
  [[ -n "${DEFAULTS[$hash]:-}" ]] && refuse "$name still holds a default value"
  [[ "$value" == your-* || "$value" == *change-me* || "$value" == *CHANGE_ME* ]] && refuse "$name still holds a placeholder"
done
for name in INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY OPS_HEALTH_TOKEN KEYCLOAK_SECRET; do
  value="$(env_get "$name")"
  [[ -z "$value" || "${#value}" -ge 32 ]] || refuse "$name is shorter than 32 characters"
done
# deploy.sh hands these to psql inside quotes, so they hold no quote, backslash or space (gen-secrets.sh's
# hex and base64 qualify); checked here so a hand-typed value is refused before anything changes.
for name in KC_DB_PASSWORD INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY; do
  value="$(env_get "$name")"
  [[ -z "$value" || "$value" =~ ^[A-Za-z0-9._~+/=-]+$ ]] || refuse "$name must hold letters, digits and ._~+/=- only"
done
kc_user="$(env_get KC_DB_USERNAME)"
[[ -z "$kc_user" || "$kc_user" =~ ^[a-z_][a-z0-9_]{0,62}$ ]] || refuse 'KC_DB_USERNAME must be a plain lower-case name'

# TLS everywhere, on the names PUBLIC_BASE_DOMAIN gives (01 §7.1).
[[ "$(env_get SUPABASE_PUBLIC_URL)" == "https://api.$domain" ]] || refuse "SUPABASE_PUBLIC_URL must be https://api.<PUBLIC_BASE_DOMAIN>"
[[ "$(env_get API_EXTERNAL_URL)" == "https://api.$domain/auth/v1" ]] || refuse "API_EXTERNAL_URL must be https://api.<PUBLIC_BASE_DOMAIN>/auth/v1"
[[ "$(env_get SITE_URL)" == https://* ]] || refuse 'SITE_URL must be https://'
if on idp-dev; then
  [[ "$(env_get KEYCLOAK_ENABLED)" == true ]] || refuse 'the idp-dev profile needs KEYCLOAK_ENABLED=true'
  [[ "$(env_get KEYCLOAK_ISSUER_URL)" == "https://idp.$domain/realms/usj-dev" ]] ||
    refuse 'KEYCLOAK_ISSUER_URL must be https://idp.<PUBLIC_BASE_DOMAIN>/realms/usj-dev'
fi

# Sign-in (08 §5.1, §5.3; B16a part 5): the providers, tenants, domains and redirects of this environment.
usj_tid='2ad96934-43e5-41c2-9761-f335fe214cc3'
guid='[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'
list_of() { tr ',' '\n' <<<"$(env_get "$1")" | tr -d ' ' | sed '/^$/d'; }
has() { grep -qxF -- "$2" <<<"$1"; }
# other_than LIST REGEX: true when a non-empty entry of LIST does not match REGEX.
other_than() { [[ -n "$(grep -vxE "$2" <<<"$1")" ]]; }
providers="$(list_of AUTH_ALLOWED_PROVIDERS)"
tids="$(list_of AUTH_ALLOWED_TIDS)"
domains="$(list_of AUTH_ALLOWED_EMAIL_DOMAINS)"
other_than "$providers" 'keycloak|azure' && refuse 'AUTH_ALLOWED_PROVIDERS may hold keycloak and azure only'
has "$providers" "$(env_get AUTH_PROVIDER)" || refuse 'AUTH_PROVIDER must be one of AUTH_ALLOWED_PROVIDERS'
for p in keycloak azure; do
  upper="${p^^}"
  # GoTrue reads 1, t and TRUE as true too: only true, false or empty (off) pass, so the rules below hold.
  [[ "$(env_get "${upper}_ENABLED")" =~ ^(true|false|)$ ]] || refuse "${upper}_ENABLED must be true or false"
  if has "$providers" "$p"; then [[ "$(env_get "${upper}_ENABLED")" == true ]]; else [[ "$(env_get "${upper}_ENABLED")" != true ]]; fi ||
    refuse "${upper}_ENABLED must be true exactly when AUTH_ALLOWED_PROVIDERS holds $p"
done
other_than "$tids" "$guid" && refuse 'AUTH_ALLOWED_TIDS must hold lower-case tenant GUIDs'
tenant=''
if has "$providers" azure; then
  tenant="$(env_get AZURE_TENANT_URL)"
  tenant="${tenant#https://login.microsoftonline.com/}"
  tenant="${tenant%/v2.0}"
  [[ "$tenant" =~ ^$guid$ ]] && has "$tids" "$tenant" ||
    refuse 'AZURE_TENANT_URL must be https://login.microsoftonline.com/<a tenant of AUTH_ALLOWED_TIDS>/v2.0'
  [[ "$app_env" != production || "$tenant" == "$usj_tid" ]] || refuse "AZURE_TENANT_URL must name USJ's tenant in production"
fi
scheme=cousj-staging
if [[ "$app_env" == production ]]; then
  scheme=cousj
  [[ "$tids" == "$usj_tid" ]] || refuse "production allows USJ's tenant only (AUTH_ALLOWED_TIDS)"
  [[ -n "$domains" ]] && ! other_than "$domains" 'usj\.edu\.lb|net\.usj\.edu\.lb' ||
    refuse 'production allows usj.edu.lb and net.usj.edu.lb only (AUTH_ALLOWED_EMAIL_DOMAINS)'
else
  has "$providers" keycloak || refuse 'staging must allow keycloak (AUTH_ALLOWED_PROVIDERS)'
  has "$tids" "$usj_tid" && refuse "staging must never allow USJ's tenant (AUTH_ALLOWED_TIDS; 08 §5.1)"
  # The realm's fixed tenant, plus the test directory's when azure is on (01 §8.1's table): no third one.
  others="$(grep -vxF -- "${tenant:-none}" <<<"$tids" | sed '/^$/d')"
  [[ "$(wc -l <<<"$others")" -le 1 ]] ||
    refuse "AUTH_ALLOWED_TIDS on staging: the realm's tenant, and the test directory's with azure (no other)"
  # Two populations on disjoint domains, so GoTrue can never link a Keycloak persona to an Entra user.
  kc_domains="$(grep -xE 'demo\.usj\.test|net\.demo\.usj\.test' <<<"$domains")"
  az_domains="$(grep -xE '[a-z0-9-]+\.onmicrosoft\.com' <<<"$domains")"
  if other_than "$domains" 'demo\.usj\.test|net\.demo\.usj\.test|[a-z0-9-]+\.onmicrosoft\.com' ||
    { [[ -n "$az_domains" ]] && ! has "$providers" azure; }; then
    refuse 'AUTH_ALLOWED_EMAIL_DOMAINS on staging: each domain belongs to one enabled provider (demo.usj.test and net.demo.usj.test for keycloak, <directory>.onmicrosoft.com for azure)'
  fi
  if { has "$providers" keycloak && [[ -z "$kc_domains" ]]; } || { has "$providers" azure && [[ -z "$az_domains" ]]; }; then
    refuse 'AUTH_ALLOWED_EMAIL_DOMAINS on staging needs a domain for each enabled provider'
  fi
fi
# Exact entries only, with this environment's app scheme (08 §5.3: a staging build never gets a production code).
has "$(list_of ADDITIONAL_REDIRECT_URLS)" "$scheme://auth/callback" ||
  refuse "ADDITIONAL_REDIRECT_URLS must hold $scheme://auth/callback"
for entry in $(list_of ADDITIONAL_REDIRECT_URLS); do
  [[ "$entry" == "$scheme://auth/callback" || "$entry" == "https://console.$domain/auth/callback" ]] && continue
  refuse "ADDITIONAL_REDIRECT_URLS may hold $scheme://auth/callback and https://console.<PUBLIC_BASE_DOMAIN>/auth/callback only"
  break
done
[[ "$(env_get JWT_EXPIRY)" == 3600 ]] || refuse 'JWT_EXPIRY must be 3600 (08 §5.3)'
[[ "$(env_get GOTRUE_SESSIONS_TIMEBOX)" == 720h ]] || refuse 'GOTRUE_SESSIONS_TIMEBOX must be 720h (the 30-day re-SSO, 08 §5.3)'

# Sign-up only through SSO (01 §6.2); the compose override forces the same, this catches a wrong file early.
for name in ENABLE_EMAIL_SIGNUP ENABLE_PHONE_SIGNUP ENABLE_ANONYMOUS_USERS ENABLE_EMAIL_AUTOCONFIRM ENABLE_PHONE_AUTOCONFIRM; do
  value="$(env_get "$name")"
  [[ -z "$value" || "$value" == false ]] || refuse "$name must be false"
done
[[ -z "$(env_get OPENAI_API_KEY)" ]] || refuse 'OPENAI_API_KEY must stay empty (no data to an AI service)'

# The client-IP chain trusts named proxies only (01 §7.2).
# Each entry a CIDR of /8 or narrower (IPv6 /16 or narrower): a wide one lets clients set their own IP.
for cidr in $(env_get TRUSTED_PROXY_CIDRS); do
  if [[ "$cidr" =~ ^([0-9]{1,3}\.){3}[0-9]{1,3}/(8|9|[12][0-9]|3[0-2])$ ||
    "$cidr" =~ ^[0-9a-fA-F:]*:[0-9a-fA-F:]*/(1[6-9]|[2-9][0-9]|1[01][0-9]|12[0-8])$ ]]; then
    continue
  fi
  refuse 'TRUSTED_PROXY_CIDRS must never trust every address (each entry a CIDR of /8 or narrower, /16 for IPv6)'
done
for name in EDGE_RATE_AUTH_PER_MIN EDGE_RATE_REALTIME_PER_MIN EDGE_RATE_API_PER_MIN; do
  value="$(env_get "$name")"
  [[ -z "$value" || "$value" =~ ^[1-9][0-9]{0,5}$ ]] || refuse "$name must be a positive number"
done

if [[ "${#findings[@]}" -gt 0 ]]; then
  printf 'preflight: refused (design 01 §5.4.4)\n' >&2
  printf '  - %s\n' "${findings[@]}" >&2
  exit 1
fi
printf 'preflight: OK (%s, profiles %s)\n' "$app_env" "${profiles:1:-1}" >&2
