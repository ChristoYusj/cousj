#!/usr/bin/env bash
echo "docker $*" >> "$COUSJ_ROOT/calls.log"
args="$*"
if [[ "$1" == run ]]; then
  for name in RESTIC_REPOSITORY RESTIC_PASSWORD AZURE_ACCOUNT_NAME AZURE_ACCOUNT_KEY AZURE_ACCOUNT_SAS; do
    [[ -n "${!name:-}" ]] && echo "$name" >> "$COUSJ_ROOT/env-seen.log"
  done
  rest=(); seen=0
  for a in "$@"; do
    ((seen)) && rest+=("$a")
    [[ "$a" == *@sha256:* ]] && seen=1
  done
  [[ -s "$COUSJ_ROOT/restic-fails" ]] && grep -qEf "$COUSJ_ROOT/restic-fails" <<<"${rest[*]}" && exit 1
  case "${rest[0]:-}" in
    cat) [[ -e "$COUSJ_ROOT/cat-fails" ]] && exit 1; [[ -e "$COUSJ_ROOT/repo-exists" ]] || exit 10 ;;
    init) : > "$COUSJ_ROOT/repo-exists" ;;
  esac
  exit $?
fi
cat > /dev/null
case "$args" in
  *pg_dumpall*) echo '-- fake globals' ;;
  *"pg_dump "*) [[ -e "$COUSJ_ROOT/dump-fails" ]] && exit 1; printf 'PGDMP-FAKE' ;;
  *"pg_restore --list"*) [[ -e "$COUSJ_ROOT/list-fails" ]] && exit 1; cat "$COUSJ_ROOT/toc" ;;
  *query_to_xml*)
    n=$(($(cat "$COUSJ_ROOT/count-calls" 2>/dev/null || echo 0) + 1)); echo "$n" > "$COUSJ_ROOT/count-calls"
    if [[ "$n" -gt 1 && -e "$COUSJ_ROOT/counts-after" ]]; then cat "$COUSJ_ROOT/counts-after"; else cat "$COUSJ_ROOT/counts"; fi ;;
  *to_regclass*) echo t ;;
  *schema_migrations*) echo '3|20261201000000' ;;
esac
exit 0
