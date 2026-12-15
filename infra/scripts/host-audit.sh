#!/usr/bin/env bash
# host-audit.sh (design 01 §5.4.3, AC-ARCH-16; B16a): checks the staging host's hardening. Run on the host by
# an administrator (sudo, since it reads sshd's effective settings). One PASS or FAIL line per control;
# exit 0 only when every control passes. The provider firewall (only 22, 80 and 443 in) is checked in the
# provider's console and recorded in B16c: nothing on the host can see it.
set -uo pipefail

failures=0
pass() { printf 'PASS %s\n' "$1"; }
fail() {
  printf 'FAIL %s\n' "$1"
  failures=$((failures + 1))
}
check() { # check DESCRIPTION COMMAND...: PASS when the command succeeds
  local what="$1"
  shift
  if "$@" >/dev/null 2>&1; then pass "$what"; else fail "$what"; fi
}

# SSH: keys only, no root, two named users (01 §5.4.3).
sshd_config="$(sshd -T 2>/dev/null)"
sshd_is() { grep -qix "$1 $2" <<<"$sshd_config"; }
check 'ssh: passwords off' sshd_is passwordauthentication no
check 'ssh: keyboard-interactive off' sshd_is kbdinteractiveauthentication no
check 'ssh: root login off' sshd_is permitrootlogin no
check 'ssh: only deploy and admin may sign in' sshd_is allowusers 'deploy admin'
check 'fail2ban is running' systemctl is-active --quiet fail2ban
check 'chrony keeps the time' systemctl is-active --quiet chrony
check 'unattended-upgrades is on' systemctl is-enabled --quiet unattended-upgrades

# Docker publishes ports past ufw: only Caddy's 80 and 443 may listen beyond 127.0.0.1.
public_ports="$(docker ps --format '{{.Names}} {{.Ports}}' | tr ',' '\n' |
  grep -E '(0\.0\.0\.0|\[::\]|:::):[0-9]+->' | grep -vE '^(cousj-caddy-1 )?\s*(0\.0\.0\.0|\[::\]|:::):(80|443)->' || true)"
if [[ -z "$public_ports" ]]; then pass 'docker: no public port but 80 and 443'; else fail "docker: public ports: $(tr '\n' ' ' <<<"$public_ports")"; fi
unrotated="$(docker ps -q | xargs -r docker inspect --format \
  '{{.Name}} {{.HostConfig.LogConfig.Type}} {{index .HostConfig.LogConfig.Config "max-size"}}' |
  grep -v ' json-file 10m$' || true)"
if [[ -z "$unrotated" ]]; then pass 'docker: every container logs to json-file, 10m per file'; else fail "docker: unrotated logs: $(tr '\n' ' ' <<<"$unrotated")"; fi

# No load generator, burner or miner: the host does real work only (01 §5.4.6, AC-ARCH-16).
burners="$(ps -eo comm= | grep -iE '^(stress|stress-ng|lookbusy|xmrig|cpuminer|minerd|neverIdle)' || true)"
if [[ -z "$burners" ]]; then pass 'no load-generator process'; else fail "load generator running: $burners"; fi

# The environment file: root only (01 §5.4.2).
env_file="${COUSJ_ENV_FILE:-/opt/cousj/.env}"
check 'the environment file is root:root 0600' bash -c "[[ \$(stat -c '%U:%G %a' '$env_file') == 'root:root 600' ]]"

if [[ "$failures" -gt 0 ]]; then
  printf 'host-audit: %d control(s) failed\n' "$failures"
  exit 1
fi
printf 'host-audit: OK\n'
