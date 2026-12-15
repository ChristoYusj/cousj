#!/usr/bin/env bash
# dns-update.sh (design 01 §5.6.3, §7.1; B16a): points the free DuckDNS name at this host's current public
# address after a rebuild or an address change, so every URL and the Keycloak issuer stay the same. Run on
# the host by an administrator. The token is passed to curl on its standard input, never on the command
# line (where `ps` would show it), and never printed.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
. "$SCRIPT_DIR/lib/common.sh"

domain="$(env_get PUBLIC_BASE_DOMAIN)"
[[ "$domain" =~ ^([a-z0-9-]+)\.duckdns\.org$ ]] || die 'PUBLIC_BASE_DOMAIN is not a <name>.duckdns.org name'
name="${BASH_REMATCH[1]}"
token="$(env_get DUCKDNS_TOKEN)"
[[ "$token" =~ ^[0-9a-f-]{36}$ ]] || die 'DUCKDNS_TOKEN is empty or not a DuckDNS token'

# An empty ip= lets DuckDNS take the address the request comes from (https://www.duckdns.org/spec.jsp).
answer="$(printf 'url = "https://www.duckdns.org/update?domains=%s&token=%s&ip="\n' "$name" "$token" |
  curl -sS --max-time 20 --config -)"
[[ "$answer" == OK ]] || die "DuckDNS refused the update (answer: ${answer:0:2})"
log "$domain now points at this host"
