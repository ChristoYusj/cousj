#!/usr/bin/env bash
# supabase-docker-diff.sh (design 01 §5.4.4; B16a): before a bump of the vendored Supabase compose, shows what
# changed upstream between the pinned commit (infra/supabase-docker/VERSION) and a newer one.
# Usage: infra/scripts/supabase-docker-diff.sh <newer upstream commit>   (from the repository root)
set -euo pipefail

new="${1:-}"
[[ "$new" =~ ^[0-9a-f]{40}$ ]] || { echo 'usage: supabase-docker-diff.sh <40-character upstream commit>' >&2; exit 2; }
old="$(sed -n 's/^commit=//p' infra/supabase-docker/VERSION)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

git -C "$work" init --quiet
git -C "$work" remote add origin https://github.com/supabase/supabase.git
git -C "$work" sparse-checkout set --no-cone docker/
git -C "$work" fetch --quiet --depth 1 --filter=blob:none origin "$old" "$new"
git -C "$work" diff --stat "$old" "$new" -- docker/
git -C "$work" diff "$old" "$new" -- docker/docker-compose.yml docker/.env.example docker/versions.md
