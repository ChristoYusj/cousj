#!/usr/bin/env bash
# Fresh random values for the host's environment file (design 01 §6.4; B16a). Sourced, never run, by
# gen-secrets.sh (prints them on a terminal) and env-assemble.sh (puts them in the file, prints nothing).
# gen_values prints NAME=value lines for the names of GENERATED_NAMES, and nothing else. The Supabase key
# set (JWT_SECRET, ANON_KEY, SERVICE_ROLE_KEY and the six new-key names) is made by upstream's own scripts.

GENERATED_NAMES=(
  POSTGRES_PASSWORD DASHBOARD_PASSWORD SECRET_KEY_BASE REALTIME_DB_ENC_KEY VAULT_ENC_KEY PG_META_CRYPTO_KEY
  LOGFLARE_PUBLIC_ACCESS_TOKEN LOGFLARE_PRIVATE_ACCESS_TOKEN S3_PROTOCOL_ACCESS_KEY_ID
  S3_PROTOCOL_ACCESS_KEY_SECRET MINIO_ROOT_PASSWORD INTERNAL_FUNCTIONS_SECRET BAN_HASH_KEY OPS_HEALTH_TOKEN
  RESTIC_PASSWORD KEYCLOAK_SECRET KC_DB_PASSWORD KC_BOOTSTRAP_ADMIN_PASSWORD
)

gen_hex() { openssl rand -hex "$1"; }
gen_b64() { openssl rand -base64 "$1" | tr -d '\n=+/' | cut -c1-"$2"; }

gen_values() {
  cat <<VALUES
POSTGRES_PASSWORD=$(gen_hex 24)
DASHBOARD_PASSWORD=$(gen_hex 16)
SECRET_KEY_BASE=$(gen_b64 64 64)
REALTIME_DB_ENC_KEY=$(gen_hex 8)
VAULT_ENC_KEY=$(gen_hex 16)
PG_META_CRYPTO_KEY=$(gen_b64 32 32)
LOGFLARE_PUBLIC_ACCESS_TOKEN=$(gen_b64 32 32)
LOGFLARE_PRIVATE_ACCESS_TOKEN=$(gen_b64 32 32)
S3_PROTOCOL_ACCESS_KEY_ID=$(gen_hex 16)
S3_PROTOCOL_ACCESS_KEY_SECRET=$(gen_hex 32)
MINIO_ROOT_PASSWORD=$(gen_hex 16)
INTERNAL_FUNCTIONS_SECRET=$(gen_hex 32)
BAN_HASH_KEY=$(gen_hex 32)
OPS_HEALTH_TOKEN=$(gen_hex 32)
RESTIC_PASSWORD=$(gen_hex 24)
KEYCLOAK_SECRET=$(gen_hex 32)
KC_DB_PASSWORD=$(gen_hex 24)
KC_BOOTSTRAP_ADMIN_PASSWORD=$(gen_hex 24)
VALUES
}
