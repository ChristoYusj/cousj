// compose-guard (design 01 §5.4.3, §5.4.4; B16a): the rules of the staging and production stack that a
// review would otherwise have to re-check by eye. It reads the vendored upstream compose and our override as
// Compose merges them (infra/compose/docker-compose.yml includes both) and fails when:
// - a service of the merged stack has no profile, or one outside 01 §5.4.4's list;
// - an upstream service keeps upstream's image: our override pins every image by digest;
// - an image, or a FROM line of a built image, is not pinned by digest or is missing from images.lock;
// - a published port binds anything but 127.0.0.1, except Caddy's 80 and 443 (Docker-published ports
//   bypass ufw, 01 §5.4.3);
// - our override mounts a file of the release checkout read-write (state lives under COUSJ_DATA_DIR).
// Usage: node tools/checks/compose-guard.ts
import { dirname, join } from 'node:path';
import { isMap, isScalar, isSeq, parseDocument, type Document } from 'yaml';
import { exists, read } from './lib/repo.ts';

export const UPSTREAM = 'infra/supabase-docker/docker-compose.yml';
export const OVERRIDE = 'infra/compose/docker-compose.cousj.yml';
export const LOCK = 'infra/compose/images.lock';

export const PROFILES = [
  'core',
  'pooler',
  'studio',
  'edge',
  'routing',
  'observability',
  'backup',
  'idp-dev',
  'mockwallet',
  'waf',
];
/** The one service that may publish public ports, and the ports it may publish (01 §5.4.3). */
const EDGE_SERVICE = 'caddy';
const EDGE_PORTS = ['80', '443'];
const PINNED = /^[\w./-]+(?::[\w.-]+)?@sha256:[0-9a-f]{64}$/;

export interface Service {
  image?: string;
  build?: string;
  profiles: string[];
  ports: string[];
  /** true when the override replaces upstream's ports (`!override`), so upstream's never publish. */
  portsReplaced: boolean;
  volumes: string[];
}

function parse(text: string): Document {
  // Compose's merge tags (!override, !reset) are unknown to the YAML library; the nodes keep their tag.
  return parseDocument(text, { logLevel: 'error' });
}

function strings(node: unknown): string[] {
  if (!isSeq(node)) return [];
  return node.items.map((item) => (isScalar(item) ? String(item.value) : JSON.stringify(item)));
}

export function services(text: string): Map<string, Service> {
  const out = new Map<string, Service>();
  const root = parse(text).get('services', true);
  if (!isMap(root)) return out;
  for (const pair of root.items) {
    const name = isScalar(pair.key) ? String(pair.key.value) : '';
    const body = pair.value;
    if (!isMap(body)) continue;
    const map = body;
    const ports = map.get('ports', true);
    const image = map.get('image');
    const build = map.get('build');
    out.set(name, {
      ...(typeof image === 'string' ? { image } : {}),
      ...(typeof build === 'string' ? { build } : {}),
      profiles: strings(map.get('profiles', true)),
      ports: strings(ports),
      portsReplaced: isSeq(ports) && ports.tag === '!override',
      volumes: strings(map.get('volumes', true)),
    });
  }
  return out;
}

export function lockLines(text: string): Set<string> {
  return new Set(
    text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line !== '' && !line.startsWith('#')),
  );
}

/** The host address of a Compose short-syntax port ("127.0.0.1:8000:8000", "8000:8000"). */
export function portBinding(spec: string): { host: string; published: string } {
  const parts = spec.replace(/\/(?:tcp|udp)$/, '').split(':');
  if (parts.length >= 3) return { host: parts[0] ?? '', published: parts[1] ?? '' };
  return { host: '0.0.0.0', published: parts.length === 2 ? (parts[0] ?? '') : (parts[0] ?? '') };
}

export function fromLines(dockerfile: string): string[] {
  return dockerfile
    .split(/\r?\n/)
    .map((line) => /^\s*FROM\s+(\S+)/i.exec(line)?.[1])
    .filter((image): image is string => image !== undefined);
}

export function checkStack(
  upstream: Map<string, Service>,
  override: Map<string, Service>,
  lock: Set<string>,
  dockerfiles: Map<string, string | undefined>,
): string[] {
  const findings: string[] = [];
  const names = new Set([...upstream.keys(), ...override.keys()]);
  for (const name of [...names].sort()) {
    const up = upstream.get(name);
    const ours = override.get(name);
    if (ours === undefined) {
      findings.push(
        `${name}: upstream service with no entry in ${OVERRIDE} (profile and pinned image)`,
      );
      continue;
    }
    if (ours.profiles.length === 0) findings.push(`${name}: no profile (01 §5.4.4)`);
    for (const profile of ours.profiles) {
      if (!PROFILES.includes(profile)) findings.push(`${name}: unknown profile "${profile}"`);
    }
    if (ours.build !== undefined) {
      const dockerfile = dockerfiles.get(name);
      if (dockerfile === undefined) {
        findings.push(`${name}: builds from ${ours.build}, which has no Dockerfile`);
      } else {
        for (const image of fromLines(dockerfile)) {
          if (!PINNED.test(image)) findings.push(`${name}: FROM ${image} is not pinned by digest`);
          else if (!lock.has(image))
            findings.push(`${name}: FROM ${image} is missing from ${LOCK}`);
        }
      }
    } else if (ours.image === undefined) {
      findings.push(`${name}: no image pinned in ${OVERRIDE}`);
    } else if (!PINNED.test(ours.image)) {
      findings.push(`${name}: image ${ours.image} is not pinned by digest`);
    } else if (!lock.has(ours.image)) {
      findings.push(`${name}: image ${ours.image} is missing from ${LOCK}`);
    }
    const ports = [...(ours.portsReplaced ? [] : (up?.ports ?? [])), ...ours.ports];
    for (const spec of ports) {
      const { host, published } = portBinding(spec);
      const publicEdge = name === EDGE_SERVICE && EDGE_PORTS.includes(published);
      if (host !== '127.0.0.1' && !publicEdge) {
        findings.push(`${name}: port ${spec} is published beyond 127.0.0.1 (01 §5.4.3)`);
      }
    }
    for (const volume of ours.volumes) {
      const [source = '', , mode = ''] = volume.split(':');
      if (source.startsWith('.') && !mode.split(',').includes('ro')) {
        findings.push(
          `${name}: ${volume} mounts a release file read-write (state goes under COUSJ_DATA_DIR)`,
        );
      }
    }
  }
  return findings;
}

/* v8 ignore next -- @preserve */
function main(): void {
  const upstream = services(read(UPSTREAM));
  const override = services(read(OVERRIDE));
  const dockerfiles = new Map<string, string | undefined>();
  for (const [name, service] of override) {
    if (service.build === undefined) continue;
    // Relative paths in the override resolve from the vendored directory (docker-compose.yml).
    const path = join(dirname(UPSTREAM), service.build, 'Dockerfile').split('\\').join('/');
    dockerfiles.set(name, exists(path) ? read(path) : undefined);
  }
  const findings = checkStack(upstream, override, lockLines(read(LOCK)), dockerfiles);
  if (findings.length > 0) {
    console.error('compose-guard: failed (design 01 §5.4.3, §5.4.4)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`compose-guard: OK (${String(override.size)} services)`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
