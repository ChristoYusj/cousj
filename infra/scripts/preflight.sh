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
# - AZURE_ENABLED=true without a usable Entra registration: client id, secret value (not its ID), a tenant URL
#   of the one tenant that AUTH_ALLOWED_TIDS lists (01 §8.3), and azure in AUTH_ALLOWED_PROVIDERS.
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
  AUTH_ALLOWED_EMAIL_DOMAINS GOTRUE_SESSIONS_TIMEBOX INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY
  EDGE_RATE_AUTH_PER_MIN EDGE_RATE_REALTIME_PER_MIN EDGE_RATE_API_PER_MIN
)
on pooler && required+=(POOLER_PROXY_PORT_TRANSACTION POOLER_TENANT_ID POOLER_DEFAULT_POOL_SIZE
  POOLER_MAX_CLIENT_CONN POOLER_DB_POOL_SIZE)
on idp-dev && required+=(KEYCLOAK_CLIENT_ID KEYCLOAK_SECRET KEYCLOAK_ISSUER_URL KC_DB_URL KC_DB_USERNAME
  KC_DB_PASSWORD KC_BOOTSTRAP_ADMIN_USERNAME KC_BOOTSTRAP_ADMIN_PASSWORD)
# GoTrue's Azure provider is on exactly when AZURE_ENABLED=true; signing in with it is AUTH_PROVIDER=azure (01 §8.5).
azure_enabled="$(env_get AZURE_ENABLED)"
[[ -z "$azure_enabled" || "$azure_enabled" == true || "$azure_enabled" == false ]] ||
  refuse 'AZURE_ENABLED must be true or false'
[[ "$(env_get AUTH_PROVIDER)" == azure && "$azure_enabled" != true ]] &&
  refuse 'AUTH_PROVIDER=azure needs AZURE_ENABLED=true'
[[ "$azure_enabled" == true ]] && required+=(AZURE_CLIENT_ID AZURE_SECRET AZURE_TENANT_URL)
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
  KC_BOOTSTRAP_ADMIN_PASSWORD INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY OPS_HEALTH_TOKEN AZURE_SECRET)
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

# The Entra test directory (01 §8.3, §8.5; AT-1), or USJ's tenant in production: checked only while the provider is
# on. The names only are printed, never a value.
if [[ "$azure_enabled" == true ]]; then
  guid='[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}'
  client_id="$(env_get AZURE_CLIENT_ID)"
  [[ -z "$client_id" || "$client_id" =~ ^$guid$ ]] ||
    refuse 'AZURE_CLIENT_ID must be the application (client) ID, a GUID'
  # The portal lists a secret's ID (a GUID) beside its value; the ID is the usual wrong paste.
  azure_secret="$(env_get AZURE_SECRET)"
  [[ "$azure_secret" =~ ^$guid$ ]] && refuse 'AZURE_SECRET looks like the secret ID, not the secret value'
  # GoTrue adds "/oauth2/v2.0/authorize" and "/v2.0" itself (the pinned auth image), so the URL ends at the
  # tenant id: a "/v2.0" suffix sends the sign-in to a page that does not exist. One directory only: never
  # "common" or "organizations".
  tenant_url="$(env_get AZURE_TENANT_URL)"
  tenant_re='^https://login[.]microsoftonline[.]com/([0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12})$'
  if [[ -n "$tenant_url" ]]; then
    if [[ "$tenant_url" =~ $tenant_re ]]; then
      tid="${BASH_REMATCH[1]}"
      # The tenant of personal Microsoft accounts (the issuer GoTrue's azure.go names): never a member directory.
      [[ "$tid" == 9188040d-6c67-4c5b-b112-36a304b66dad ]] &&
        refuse 'AZURE_TENANT_URL must not be the tenant of personal Microsoft accounts'
      [[ ",$(env_get AUTH_ALLOWED_TIDS)," == *",$tid,"* ]] ||
        refuse "AZURE_TENANT_URL's tenant is not in AUTH_ALLOWED_TIDS"
    elif [[ "$tenant_url" =~ ^https://login[.]microsoftonline[.]com/[0-9a-f-]{36}/v2[.]0/?$ ]]; then
      refuse 'AZURE_TENANT_URL must be https://login.microsoftonline.com/<tenant-id>, without /v2.0'
    else
      refuse 'AZURE_TENANT_URL must be https://login.microsoftonline.com/<tenant-id> (lower-case GUID, no trailing slash)'
    fi
  fi
  [[ ",$(env_get AUTH_ALLOWED_PROVIDERS)," == *",azure,"* ]] ||
    refuse 'AUTH_ALLOWED_PROVIDERS must include azure while AZURE_ENABLED=true'
fi

# TLS everywhere, on the names PUBLIC_BASE_DOMAIN gives (01 §7.1).
[[ "$(env_get SUPABASE_PUBLIC_URL)" == "https://api.$domain" ]] || refuse "SUPABASE_PUBLIC_URL must be https://api.<PUBLIC_BASE_DOMAIN>"
[[ "$(env_get API_EXTERNAL_URL)" == "https://api.$domain/auth/v1" ]] || refuse "API_EXTERNAL_URL must be https://api.<PUBLIC_BASE_DOMAIN>/auth/v1"
[[ "$(env_get SITE_URL)" == https://* ]] || refuse 'SITE_URL must be https://'
if on idp-dev; then
  [[ "$(env_get KEYCLOAK_ENABLED)" == true ]] || refuse 'the idp-dev profile needs KEYCLOAK_ENABLED=true'
  [[ "$(env_get KEYCLOAK_ISSUER_URL)" == "https://idp.$domain/realms/usj-dev" ]] ||
    refuse 'KEYCLOAK_ISSUER_URL must be https://idp.<PUBLIC_BASE_DOMAIN>/realms/usj-dev'
fi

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
