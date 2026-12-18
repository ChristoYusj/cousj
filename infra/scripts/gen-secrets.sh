#!/usr/bin/env bash
# gen-secrets.sh (design 01 §6.4; B16a): prints fresh random values for the host's environment file, grouped
# by variable name, on the terminal only. It writes no file and keeps nothing: the student pastes each value
# into /opt/cousj/.env and the password manager. The Supabase key set (JWT_SECRET, ANON_KEY,
# SERVICE_ROLE_KEY, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, JWT_KEYS, JWT_JWKS and the two
# asymmetric keys) comes from upstream's utils/generate-keys.sh and utils/add-new-auth-keys.sh instead.
# The host's file is normally made by env-assemble.sh (it uses the same values and runs those two scripts);
# this one stays for printing a single fresh value, for example when one secret is rotated by hand.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/gen-values.sh
. "$SCRIPT_DIR/lib/gen-values.sh"

[[ -t 1 ]] || { echo 'gen-secrets: prints to a terminal only (no redirect, no pipe)' >&2; exit 1; }

gen_values
