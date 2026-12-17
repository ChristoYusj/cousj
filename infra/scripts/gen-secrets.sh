#!/usr/bin/env bash
# gen-secrets.sh (design 01 §6.4; B16a): prints fresh random values for the host's environment file, grouped
# by variable name, on the terminal only. It writes no file and keeps nothing: the student pastes each value
# into /opt/cousj/.env and the password manager. The Supabase key set (JWT_SECRET, ANON_KEY,
# SERVICE_ROLE_KEY, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, JWT_KEYS, JWT_JWKS and the two
# asymmetric keys) comes from upstream's utils/generate-keys.sh and utils/add-new-auth-keys.sh instead,
# run in a scratch copy of infra/supabase-docker (they edit files where they run; docs/runbooks/staging-host.md).
set -euo pipefail

hex() { openssl rand -hex "$1"; }
b64() { openssl rand -base64 "$1" | tr -d '\n=+/' | cut -c1-"$2"; }

[[ -t 1 ]] || { echo 'gen-secrets: prints to a terminal only (no redirect, no pipe)' >&2; exit 1; }

cat <<VALUES
POSTGRES_PASSWORD=$(hex 24)
DASHBOARD_PASSWORD=$(hex 16)
SECRET_KEY_BASE=$(b64 64 64)
REALTIME_DB_ENC_KEY=$(hex 8)
VAULT_ENC_KEY=$(hex 16)
PG_META_CRYPTO_KEY=$(b64 32 32)
LOGFLARE_PUBLIC_ACCESS_TOKEN=$(b64 32 32)
LOGFLARE_PRIVATE_ACCESS_TOKEN=$(b64 32 32)
S3_PROTOCOL_ACCESS_KEY_ID=$(hex 16)
S3_PROTOCOL_ACCESS_KEY_SECRET=$(hex 32)
MINIO_ROOT_PASSWORD=$(hex 16)
INTERNAL_FUNCTIONS_SECRET=$(hex 32)
BAN_HASH_KEY=$(hex 32)
OPS_HEALTH_TOKEN=$(hex 32)
RESTIC_PASSWORD=$(hex 24)
KEYCLOAK_SECRET=$(hex 32)
KC_DB_PASSWORD=$(hex 24)
KC_BOOTSTRAP_ADMIN_PASSWORD=$(hex 24)
VALUES
