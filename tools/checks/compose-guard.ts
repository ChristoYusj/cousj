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
  /** `privileged: true` and the namespace keys set to `host` (network_mode, pid, ipc, userns_mode). */
  hostPowers: string[];
  capAdd: string[];
  /** The `command` list, one word per item; empty when the service sets none or writes a shell string. */
  command: string[];
  /** false when the service writes a `command` that is not a plain list (a shell string, `!reset`). */
  commandReadable: boolean;
  /** true when the service sets an `entrypoint`, which would take the words of `command` as its own arguments. */
  entrypoint: boolean;
}

const HOST_NAMESPACES = ['network_mode', 'pid', 'ipc', 'userns_mode'];
/** The one extra capability allowed, and to whom: Caddy binds 80 and 443 as a non-root process. */
const EDGE_CAPS = ['NET_BIND_SERVICE'];

function parse(text: string): Document {
  // Compose's merge tags (!override, !reset) are unknown to the YAML library; the nodes keep their tag.
  return parseDocument(text, { logLevel: 'error' });
}

function strings(node: unknown): string[] {
  if (!isSeq(node)) return [];
  return node.items.map((item) => (isScalar(item) ? String(item.value) : JSON.stringify(item)));
}

function commandReadable(node: unknown): boolean {
  if (node === undefined) return true;
  return isSeq(node) && node.tag === undefined && node.items.every((item) => isScalar(item));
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
      hostPowers: [
        ...(map.get('privileged') === true ? ['privileged: true'] : []),
        ...HOST_NAMESPACES.filter((key) => map.get(key) === 'host').map((key) => `${key}: host`),
      ],
      capAdd: strings(map.get('cap_add', true)),
      command: strings(map.get('command', true)),
      commandReadable: commandReadable(map.get('command', true)),
      entrypoint: map.has('entrypoint'),
    });
  }
  return out;
}

/** The database service, and the Postgres log settings that must be 0 on its command line (01 §14.1, AR-7). */
const DB_SERVICE = 'db';
export const DB_ZERO_SETTINGS = ['log_parameter_max_length', 'log_parameter_max_length_on_error'];

/**
 * The server settings a Postgres command line sets, the last one winning as Postgres reads it:
 * `-c name=value`, `-cname=value` and `--name=value`.
 */
export function commandSettings(command: string[]): Map<string, string> {
  const out = new Map<string, string>();
  const set = (text: string | undefined): void => {
    const at = text?.indexOf('=') ?? -1;
    if (text === undefined || at < 1) return;
    out.set(text.slice(0, at).trim().toLowerCase().replaceAll('-', '_'), text.slice(at + 1).trim());
  };
  command.forEach((word, index) => {
    if (word === '-c') set(command[index + 1]);
    else if (word.startsWith('-c') && word.length > 2) set(word.slice(2));
    else if (word.startsWith('--')) set(word.slice(2));
  });
  return out;
}

/**
 * The words of a command line that commandSettings cannot read with certainty: a single-dash word other than
 * `-c` and `-cNAME=VALUE` (Postgres reads `-Fc NAME=VALUE` as `-F -c NAME=VALUE`, which this reader would miss).
 */
export function unreadableWords(command: string[]): string[] {
  return command.filter((word) => /^-[^-]/.test(word) && !/^-c(?:.+=.*)?$/.test(word));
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
  // A Compose variable (`${EDGE_BIND_ADDRESS:-0.0.0.0}`) holds colons of its own: it is one part, the host.
  const parts = spec.replace(/\/(?:tcp|udp)$/, '').split(/:(?![^{]*\})/);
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
    // Host-level powers count from either file: Compose merges them, so the override cannot hide one.
    for (const power of [...(up?.hostPowers ?? []), ...ours.hostPowers]) {
      findings.push(
        power === 'privileged: true'
          ? `${name}: privileged: true gives the container the host (01 §5.4.3)`
          : `${name}: ${power} shares the host's namespace (01 §5.4.3)`,
      );
    }
    for (const cap of [...(up?.capAdd ?? []), ...ours.capAdd]) {
      if (!(name === EDGE_SERVICE && EDGE_CAPS.includes(cap))) {
        findings.push(`${name}: cap_add ${cap} (only Caddy's NET_BIND_SERVICE is allowed)`);
      }
    }
    for (const volume of [...(up?.volumes ?? []), ...ours.volumes]) {
      if (/docker\.sock|DOCKER_SOCKET/.test(volume)) {
        findings.push(`${name}: ${volume} mounts the Docker socket (01 §5.4.3)`);
      }
    }
    if (name === DB_SERVICE) {
      // Compose replaces a command, never merges it: the override's wins when it sets one.
      if (!ours.commandReadable) {
        findings.push(
          `${name}: the command in ${OVERRIDE} is not a plain list of words, so its settings cannot be read (01 §14.1, AR-7)`,
        );
      }
      // An entrypoint, or a command that does not start with `postgres`, would wrap the words below and could
      // drop them: neither is allowed on the database (the image's own entrypoint runs `postgres` directly).
      if (up?.entrypoint === true || ours.entrypoint) {
        findings.push(`${name}: an entrypoint on the database could drop the command's settings`);
      }
      const base = up?.command ?? [];
      const effective = ours.command.length > 0 ? ours.command : base;
      if (effective.length > 0 && effective[0] !== 'postgres') {
        findings.push(
          `${name}: the command must start with postgres (not ${String(effective[0])})`,
        );
      }
      for (const word of unreadableWords(effective)) {
        findings.push(`${name}: command word ${word} cannot be read (use -c NAME=VALUE)`);
      }
      const settings = commandSettings(effective);
      for (const setting of DB_ZERO_SETTINGS) {
        if (ours.commandReadable && settings.get(setting) !== '0') {
          findings.push(`${name}: ${setting} is not 0 on the command line (01 §14.1, AR-7)`);
        }
      }
      // Upstream's own flags stay: a new vendored flag the override leaves out would be dropped silently.
      if (ours.command.length > 0) {
        for (const [key, value] of commandSettings(base)) {
          if (settings.get(key) !== value) {
            findings.push(
              `${name}: upstream's command sets ${key}=${value} and the override's command does not (Compose replaces a command)`,
            );
          }
        }
      }
    }
    const ports = [...(ours.portsReplaced ? [] : (up?.ports ?? [])), ...ours.ports];
    for (const spec of ports) {
      const { host, published } = portBinding(spec);
      // Caddy serves HTTP/1.1 and HTTP/2 over TCP only (Caddyfile.tmpl `protocols h1 h2`): no UDP port.
      const publicEdge =
        name === EDGE_SERVICE && EDGE_PORTS.includes(published) && !spec.endsWith('/udp');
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
