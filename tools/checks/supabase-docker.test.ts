// The vendored Supabase self-host compose (design 01 §5.4.4; B16a): upstream's docker/ directory, unedited, at
// the commit infra/supabase-docker/VERSION names. Each file is pinned by its git blob SHA-1 at that commit, so
// an edit in place, a missing file or an extra one fails here. A bump replaces the directory and these hashes
// in one reviewed PR, after infra/scripts/supabase-docker-diff.sh has shown what changed upstream.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { read, repoRoot, walk } from './lib/repo.ts';

const DIR = 'infra/supabase-docker';
const COMMIT = 'd65dacdb74d173f73839c98c09d74ddcc88a6502';

// git ls-tree -r <COMMIT> docker/, without the files VERSION leaves out (and says why).
// Blob first, then path: a path with "keys" or "passwd" in it before a hash reads like a credential to
// gitleaks' generic rule, and the order keeps the pins out of its way without an allowlist.
const PINNED: [blob: string, path: string][] = [
  ['95aa9f9114204497683680cfe7c54b722015f806', '.gitattributes'],
  ['28a65669393e3ff721cef2576fee7ec91117ee4d', '.gitignore'],
  ['8d6f6774b48a0309db7ec7de234b923f6f6e5cc2', 'README.md'],
  ['1300627d3390627e3bbb3e97196b2a3c1af43b85', 'docker-compose.caddy.yml'],
  ['93ff2b0cfbc8939f286881a5e26541a2ea95958c', 'docker-compose.envoy.yml'],
  ['d2a52bf9815a7f6ca836b5757cc5cbc6856d07d9', 'docker-compose.kong.yml'],
  ['8b804c4ed0a93715931d2b73b14384ee04a87e62', 'docker-compose.logs.yml'],
  ['099efc9de0905c739831a1efc9205974b467e485', 'docker-compose.nginx.yml'],
  ['f87fe8c4828f354d6f73ba171d5d3f6295ed7370', 'docker-compose.pg15.yml'],
  ['a8e37117e1bc3287686886ce5937a46e64d28e67', 'docker-compose.pg17.yml'],
  ['e823ec6bfffc5fcec782b89a978103c7f07e4be0', 'docker-compose.pgbouncer.yml'],
  ['1d2fdd26c26f5ef16cf60cde5772a4d118e7a64c', 'docker-compose.rustfs.yml'],
  ['c8371b577d996ee9fccdff8d1b709fde3c197c1d', 'docker-compose.s3.yml'],
  ['fea4829e6626088bab017816a4f11614ebe89573', 'docker-compose.yml'],
  ['aada4eb5e01345baea5913c36029d78d1a826afd', 'reset.sh'],
  ['397816869d651cfb27cde92ea1cc76866fc838a3', 'run.sh'],
  ['007d0c2464789703bac58548fbb4a4380d3d9c6d', 'setup.sh'],
  ['cf3313b639ff2d05429f4937fd1b7c05d1521c14', 'update.sh'],
  ['965a0614b29c59e300ae2c9dfd9f6ea1feca6252', 'upgrades.json'],
  ['7c1e7b762584fb054fcc14baf841c6da48aa7710', 'utils/add-new-auth-keys.sh'],
  ['40c9122f3733895a305c73219c84c538367119a8', 'utils/db-passwd.sh'],
  ['da1fc19218cf50146e9ca6f7313248ba94d22a2e', 'utils/generate-keys.sh'],
  ['d13b1707337679b2ceb70fb112b093e54b3f7516', 'utils/reassign-owner.sh'],
  ['cbb9f1b774a341b19564a1b74a5ca3bcf3a0c0cd', 'utils/rotate-new-api-keys.sh'],
  ['c05a7b25718934dd214ab9eed8b3ccb1e0a5aa08', 'utils/upgrade-pg17.sh'],
  ['a65750d733aae67a0bde8dcd25a86017e7d42330', 'volumes/api/envoy/cds.yaml'],
  ['2c67584a30e151879e11b21939b9f1ed9857a38f', 'volumes/api/envoy/docker-entrypoint.sh'],
  ['def443b68817921d98180b58d558006a2f86233f', 'volumes/api/envoy/envoy.yaml'],
  ['b28723dc902366c821bccb4bb2d3f04af978cd3e', 'volumes/api/envoy/lds.template.yaml'],
  ['c5180dbbfaef6f584aa0df80c131be3afdeae238', 'volumes/api/kong-entrypoint.sh'],
  ['04f4aa3c1bbd0993fd7b2270e00dc549331e7eec', 'volumes/api/kong.yml'],
  ['6236ae1bccc21f929362bb617947174ccd1519d3', 'volumes/db/_supabase.sql'],
  ['e69de29bb2d1d6434b8b29ae775ad8c2e48c5391', 'volumes/db/init/data.sql'],
  ['09a728366624abe35e2a54cdda333a5c5d5f3ebe', 'volumes/db/jwt.sql'],
  ['255c0f407b8d5b1c72b75c4daad0ca4fe3ff3eef', 'volumes/db/logs.sql'],
  ['162c5b96aae50ab4c03b034a2d096898b1df4cd0', 'volumes/db/pooler.sql'],
  ['4d4b9ffb912b9312dd78257956c180f12913264d', 'volumes/db/realtime.sql'],
  ['8f7161a6db66d75288722b60577ed30c81cc4f62', 'volumes/db/roles.sql'],
  ['fe273decb89efc18c75e6f4a77953402c8f36555', 'volumes/db/webhooks.sql'],
  ['db206e8f4672a6a07efdc38f487de0ecfd3dee52', 'volumes/functions/deno.jsonc'],
  ['50d0e6be8c46df9090503441a92f2fc4c522f93c', 'volumes/functions/hello/index.ts'],
  ['03451d55ea7c8ae37a74a2f67e90de9bc16c9cf9', 'volumes/functions/main/events/index.ts'],
  ['da05d1a15d2a4070764458026eda87386c18a811', 'volumes/functions/main/index.ts'],
  ['f4646ef4630cd87490a59b61c71ab4b6f494a897', 'volumes/functions/main/logging.ts'],
  ['1b0a72fe8d8aab2d21319bb28da2f2e79af7b8c6', 'volumes/functions/main/memory-pressure.ts'],
  ['1b4476bb1bee15edb97a866ff1bac843e4897569', 'volumes/logs/vector.yml'],
  ['06f05e1b4acde4c34b25a136c6a701e651655a44', 'volumes/pooler/pooler.exs'],
  ['9865adcdf37bcdbeb71923b0ab79755bb8ec4b15', 'volumes/proxy/caddy/Caddyfile'],
  ['6f0af396bedbac067af7fbffd7ce5ccb8209e1c2', 'volumes/proxy/nginx/supabase-nginx.conf.tpl'],
  ['66378ff0195ee6eb46c8ec10a85f2a828e985301', 'volumes/realtime/docker-entrypoint.sh'],
  ['e69de29bb2d1d6434b8b29ae775ad8c2e48c5391', 'volumes/snippets/.gitkeep'],
  ['e69de29bb2d1d6434b8b29ae775ad8c2e48c5391', 'volumes/storage/.gitkeep'],
];

/** The git blob SHA-1 of a file, as `git hash-object` computes it. */
function blob(path: string): string {
  const bytes = readFileSync(path);
  return createHash('sha1')
    .update(`blob ${String(bytes.length)}\0`)
    .update(bytes)
    .digest('hex');
}

describe('infra/supabase-docker is upstream at the pinned commit (01 §5.4.4)', () => {
  it('holds exactly the pinned files, unedited, besides VERSION', () => {
    const found = Object.fromEntries(
      walk(DIR)
        .filter((path) => path !== `${DIR}/VERSION`)
        .map((path) => [path.slice(DIR.length + 1), blob(join(repoRoot, path))]),
    );
    expect(found).toEqual(Object.fromEntries(PINNED.map(([hash, path]) => [path, hash])));
  });

  it('names the same commit in VERSION and in the compose example', () => {
    expect(read(`${DIR}/VERSION`)).toContain(`commit=${COMMIT}`);
    expect(read('infra/compose/.env.example')).toContain(COMMIT);
  });
});
