#!/usr/bin/env bash
# bootstrap-admin.sh (design 06 §5.7; 02 §6.1.6; B09): makes the first admin, and is the break-glass when every
# admin is locked out. Run on the server, as the database owner, by STI (production) or the student (staging,
# local). The person signs in once first, so their account and its private.identity_links row exist; the
# script names them by tenant id and object id only, never by e-mail (mutable, never used for
# authorization, 08 §5.2). private.bootstrap_admin refuses an unknown tid + oid and an account that is not
# active, and writes the role.bootstrap audit row. Before it is run, the person has signed USJ's staff
# confidentiality commitment (08 §13.1).
#
# Usage: bootstrap-admin.sh --tid <tenant-id> --oid <object-id>
# The database connection: BOOTSTRAP_PSQL, the psql command line to run (default: psql, with the libpq
# environment of the host), for example "docker compose exec -T db psql -U postgres -d postgres".
set -euo pipefail

readonly UUID='^[0-9A-Fa-f]{8}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{4}-[0-9A-Fa-f]{12}$'

fail() {
  echo "bootstrap-admin: $1" >&2
  echo 'usage: bootstrap-admin.sh --tid <tenant-id> --oid <object-id>' >&2
  exit 2
}

for arg in "$@"; do
  case "$arg" in
    *@*) fail 'an e-mail is never an argument: name the person by --tid and --oid (06 §5.7)' ;;
  esac
done

tid=''
oid=''
while [ "$#" -gt 0 ]; do
  case "$1" in
    --tid)
      [ "$#" -ge 2 ] || fail '--tid needs a value'
      tid="$2"
      shift 2
      ;;
    --oid)
      [ "$#" -ge 2 ] || fail '--oid needs a value'
      oid="$2"
      shift 2
      ;;
    *) fail "unknown argument: $1" ;;
  esac
done

[[ "$tid" =~ $UUID ]] || fail '--tid must be the tenant id, a UUID'
[[ "$oid" =~ $UUID ]] || fail '--oid must be the object id, a UUID'

read -r -a psql_cmd <<< "${BOOTSTRAP_PSQL:-psql}"
# The ids reach SQL only as psql variables, quoted by psql (:'tid'), after the UUID checks above.
"${psql_cmd[@]}" -X -q -A -t -v ON_ERROR_STOP=1 -v tid="$tid" -v oid="$oid" <<'SQL'
select private.bootstrap_admin(:'tid'::uuid, :'oid'::uuid);
SQL
