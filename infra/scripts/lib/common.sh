#!/usr/bin/env bash
# Shared helpers of the host scripts (design 01 §5.4; B16a). Sourced, never run. Bash only, Ubuntu 24.04.
# The host's environment file is read line by line with env_get, never sourced, so no value in it can run
# as a command, and no value is ever printed: messages name variables, not their contents.

# The host layout (01 §5.4.2). Tests point COUSJ_ROOT at a scratch folder.
COUSJ_ROOT="${COUSJ_ROOT:-/opt/cousj}"
ENV_FILE="${COUSJ_ENV_FILE:-$COUSJ_ROOT/.env}"

log() { printf '%s %s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$*" >&2; }
die() {
  log "error: $*"
  exit 1
}

# env_get NAME: the value of NAME in the environment file, empty when unset. Accepts NAME=value,
# NAME="value" and NAME='value', like Compose; the last assignment wins.
env_get() {
  local name="$1" line value=''
  [[ "$name" =~ ^[A-Z][A-Z0-9_]*$ ]] || die "env_get: bad variable name"
  [[ -r "$ENV_FILE" ]] || die "cannot read the environment file $ENV_FILE"
  while IFS= read -r line || [[ -n "$line" ]]; do
    line="${line%$'\r'}"
    if [[ "$line" == "$name="* ]]; then
      value="${line#"$name="}"
      if [[ "$value" =~ ^\"(.*)\"$ || "$value" =~ ^\'(.*)\'$ ]]; then value="${BASH_REMATCH[1]}"; fi
    fi
  done <"$ENV_FILE"
  printf '%s' "$value"
}

# compose RELEASE_DIR ARGS...: docker compose on that release's stack, with the host's environment file.
compose() {
  local release="$1"
  shift
  # The release folder is named by its commit; ops-health reports it (01 §14.5).
  COUSJ_RELEASE="${release##*/}" docker compose --project-name cousj --env-file "$ENV_FILE" \
    -f "$release/infra/compose/docker-compose.yml" "$@"
}
