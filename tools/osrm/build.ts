// Builds the Lebanon routing graph (B15; design 01 §9.1, 04 §3.1) and checks it. Run by the osrm-data workflow
// (and on any Linux machine with Docker): it downloads Geofabrik's Lebanon extract, refuses it unless it matches
// the MD5 file Geofabrik publishes beside it, then runs osrm-extract (car profile), osrm-partition and
// osrm-customize in the OSRM image pinned by digest (tools/osrm/sources.json), with no network, no capability,
// a read-only root and the work folder as its only mount, and finally loads the graph once (`--trial`). The
// result is `<out>/<extract date>/lebanon.osrm.*` with a manifest.json; the extract itself is not kept.
// `--check` serves a build on 127.0.0.1 for a minute and runs the golden routes and the campus snaps.
// Usage: node tools/osrm/build.ts --out <folder>
//        node tools/osrm/build.ts --check <folder>/<yyyymmdd> | --check-latest <folder>
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  appendFileSync,
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { read } from '../checks/lib/repo.ts';
import { ROUTED, imageRef, loadSources, type Sources } from './osrm.ts';

export const CAMPUSES = 'docs/design/campuses.json';

export interface Campus {
  code: string;
  lat: number;
  lon: number;
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
export type Run = (cmd: string, args: string[]) => void;
export type Query = (path: string) => Promise<unknown>;

const DATE = /^\d{8}$/;
const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** The active campuses of the design list (a build check only: the app reads the campuses table). */
export function activeCampuses(): Campus[] {
  const doc = JSON.parse(read(CAMPUSES)) as {
    campuses: (Campus & { active_default?: boolean })[];
  };
  return doc.campuses
    .filter((campus) => campus.active_default === true)
    .map(({ code, lat, lon }) => ({ code, lat, lon }));
}

/** The extract's date, from Geofabrik's Last-Modified, as `yyyymmdd` (UTC). */
export function pbfDate(lastModified: string | null): string {
  const time = lastModified === null ? Number.NaN : Date.parse(lastModified);
  if (Number.isNaN(time)) throw new Error('the extract came with no Last-Modified date');
  return new Date(time).toISOString().slice(0, 10).replaceAll('-', '');
}

export function parseMd5(text: string): string {
  const hex = /^([0-9a-fA-F]{32})(?:\s|$)/.exec(text.trim())?.[1];
  if (hex === undefined) throw new Error('the .md5 answer is not an MD5 file');
  return hex.toLowerCase();
}

/** One GET with no redirect, refused over `maxBytes` (declared or streamed). The error names the host only. */
export async function download(
  fetch: Fetch,
  url: string,
  maxBytes: number,
): Promise<{ bytes: Buffer; lastModified: string | null }> {
  const host = new URL(url).host;
  const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(600_000) });
  if (!response.ok) throw new Error(`HTTP ${String(response.status)} from ${host}`);
  const declared = Number(response.headers.get('content-length') ?? '0');
  if (declared > maxBytes) throw new Error(`${host}: over ${String(maxBytes)} bytes`);
  const chunks: Buffer[] = [];
  let size = 0;
  if (response.body !== null) {
    for await (const chunk of response.body) {
      size += (chunk as Uint8Array).byteLength;
      if (size > maxBytes) throw new Error(`${host}: over ${String(maxBytes)} bytes`);
      chunks.push(Buffer.from(chunk as Uint8Array));
    }
  }
  return { bytes: Buffer.concat(chunks), lastModified: response.headers.get('last-modified') };
}

/** One OSRM tool in the pinned image: offline, unprivileged, read-only root, the work folder as /data. */
export function dockerArgs(
  image: string,
  dir: string,
  user: string,
  command: readonly string[],
): string[] {
  return [
    'run',
    '--rm',
    '--network',
    'none',
    '--user',
    user,
    '--read-only',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges',
    '--volume',
    `${dir}:/data`,
    image,
    ...command,
  ];
}

export function STEPS(profile: string): string[][] {
  return [
    ['osrm-extract', '-p', profile, '/data/lebanon.osm.pbf'],
    ['osrm-partition', '/data/lebanon.osrm'],
    ['osrm-customize', '/data/lebanon.osrm'],
  ];
}

export async function build(options: {
  sources: Sources;
  out: string;
  user: string;
  fetch: Fetch;
  run: Run;
}): Promise<{ date: string; dir: string }> {
  const { sources, out, user, fetch, run } = options;
  const expected = parseMd5((await download(fetch, sources.osm.md5, 1024)).bytes.toString('utf8'));
  const pbf = await download(fetch, sources.osm.url, sources.osm.maxBytes);
  const md5 = createHash('md5').update(pbf.bytes).digest('hex');
  if (md5 !== expected)
    throw new Error(`MD5 mismatch: the extract is ${md5}, Geofabrik says ${expected}`);
  const date = pbfDate(pbf.lastModified);
  const dir = join(out, date);
  if (existsSync(dir)) throw new Error(`${out} already holds ${date}`);
  const work = join(out, `.work-${date}`);
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true });
  try {
    writeFileSync(join(work, 'lebanon.osm.pbf'), pbf.bytes);
    const image = imageRef(sources);
    for (const step of STEPS(sources.osrm.profile))
      run('docker', dockerArgs(image, work, user, step));
    rmSync(join(work, 'lebanon.osm.pbf'));
    run(
      'docker',
      dockerArgs(image, work, user, [
        'osrm-routed',
        '--algorithm',
        'mld',
        '--trial=1',
        '/data/lebanon.osrm',
      ]),
    );
    const manifest = {
      date,
      extract: sources.osm.url,
      md5,
      image,
      profile: sources.osrm.profile,
      licence: sources.osm.licence,
    };
    writeFileSync(join(work, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
    // osrm-extract writes lebanon.osrm.fileIndex as 0700, and the service runs as nobody: every file 0644.
    for (const file of readdirSync(work)) chmodSync(join(work, file), 0o644);
    chmodSync(work, 0o755);
    renameSync(work, dir);
  } catch (error) {
    rmSync(work, { recursive: true, force: true });
    throw error;
  }
  return { date, dir };
}

/** The newest `<yyyymmdd>` folder of `out`. */
export function latestBuild(out: string): string {
  const dates = (existsSync(out) ? readdirSync(out) : []).filter((name) => DATE.test(name)).sort();
  const last = dates.at(-1);
  if (last === undefined) throw new Error(`${out} holds no build`);
  return join(out, last);
}

export function outputLines(result: { date: string; dir: string }): string {
  return `date=${result.date}\ndir=${result.dir}\n`;
}

function distanceOf(answer: unknown, key: 'routes' | 'waypoints'): number | string {
  if (!isObject(answer)) return 'no distance in the answer';
  if (answer['code'] !== 'Ok') return `OSRM answered ${String(answer['code'])}`;
  const first: unknown = Array.isArray(answer[key]) ? (answer[key] as unknown[])[0] : undefined;
  const distance = isObject(first) ? first['distance'] : undefined;
  return typeof distance === 'number' ? distance : 'no distance in the answer';
}

/** The golden routes (01 §9.1) and a snap of every active campus within route.max_snap_m (04 §3.1). */
export async function goldenCheck(
  sources: Sources,
  campuses: Campus[],
  query: Query,
): Promise<string[]> {
  const findings: string[] = [];
  for (const route of sources.golden) {
    const path = `/route/v1/driving/${route.from.join(',')};${route.to.join(',')}?overview=false`;
    const distance = distanceOf(await query(path), 'routes');
    if (typeof distance === 'string') findings.push(`${route.name}: ${distance}`);
    else if (distance < route.minM || distance > route.maxM)
      findings.push(
        `${route.name}: ${String(Math.round(distance))} m, expected ${String(route.minM)}-${String(route.maxM)} m`,
      );
  }
  for (const campus of campuses) {
    const path = `/nearest/v1/driving/${String(campus.lon)},${String(campus.lat)}?number=1`;
    const distance = distanceOf(await query(path), 'waypoints');
    if (typeof distance === 'string') findings.push(`${campus.code}: ${distance}`);
    else if (distance > sources.maxSnapM)
      findings.push(
        `${campus.code}: snaps ${String(Math.round(distance))} m away, over ${String(sources.maxSnapM)} m`,
      );
  }
  return findings;
}

export type Args =
  | { mode: 'build'; out: string }
  | { mode: 'check'; dir: string }
  | { mode: 'check-latest'; out: string };

export function parseArgs(argv: string[]): Args {
  const [flag, value, ...rest] = argv;
  if (value !== undefined && value !== '' && rest.length === 0) {
    if (flag === '--out') return { mode: 'build', out: value };
    if (flag === '--check') return { mode: 'check', dir: value };
    if (flag === '--check-latest') return { mode: 'check-latest', out: value };
  }
  throw new Error(
    'usage: node tools/osrm/build.ts --out <folder> | --check <folder>/<yyyymmdd> | --check-latest <folder>',
  );
}

/** The server for `--check`: the compose command, on 127.0.0.1 only, the graph read-only. */
export function serveArgs(
  image: string,
  dir: string,
  user: string,
  name: string,
  port: number,
): string[] {
  return [
    'run',
    '--detach',
    '--name',
    name,
    '--publish',
    `127.0.0.1:${String(port)}:5000`,
    '--user',
    user,
    '--read-only',
    '--cap-drop',
    'ALL',
    '--security-opt',
    'no-new-privileges',
    '--volume',
    `${dir}:/data:ro`,
    image,
    ...ROUTED,
  ];
}

/** Serves `dir`, waits for it (up to `tries` seconds), runs the golden check, and always removes the server. */
export async function check(options: {
  sources: Sources;
  campuses: Campus[];
  dir: string;
  user: string;
  run: Run;
  fetch: Fetch;
  tries?: number;
  pause?: () => Promise<void>;
}): Promise<string[]> {
  const { sources, campuses, dir, user, run, fetch } = options;
  const name = `osrm-check-${String(process.pid)}`;
  const port = 5999;
  const pause = options.pause ?? (() => new Promise<void>((done) => setTimeout(done, 1000)));
  try {
    run('docker', serveArgs(imageRef(sources), dir, user, name, port));
    const query: Query = async (path) =>
      (await fetch(`http://127.0.0.1:${String(port)}${path}`, { redirect: 'error' })).json();
    for (let attempt = 1; ; attempt += 1) {
      try {
        await query('/nearest/v1/driving/35.5,33.9?number=1');
        break;
      } catch (error) {
        if (attempt >= (options.tries ?? 120)) throw error;
        await pause();
      }
    }
    return await goldenCheck(sources, campuses, query);
  } finally {
    // Also after a failed `docker run`, which can leave a created container behind; a cleanup error never
    // hides the first one.
    try {
      run('docker', ['rm', '--force', name]);
    } catch {
      console.error(`osrm: could not remove the check server ${name}`);
    }
  }
}

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const sources = loadSources();
  const user = `${String(process.getuid?.() ?? 0)}:${String(process.getgid?.() ?? 0)}`;
  const run: Run = (cmd, argv) => {
    execFileSync(cmd, argv, { stdio: ['ignore', 'inherit', 'inherit'] });
  };
  if (args.mode === 'build') {
    const result = await build({ sources, out: resolve(args.out), user, fetch, run });
    const output = process.env['GITHUB_OUTPUT'];
    if (output !== undefined && output !== '') appendFileSync(output, outputLines(result));
    console.log(`osrm: built ${result.dir}`);
    return;
  }
  const dir = resolve(args.mode === 'check' ? args.dir : latestBuild(args.out));
  const findings = await check({ sources, campuses: activeCampuses(), dir, user, run, fetch });
  if (findings.length > 0) {
    console.error(`osrm: the golden check failed on ${dir}`);
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`osrm: golden routes and campus snaps OK on ${dir}`);
}

/* v8 ignore next -- @preserve */
if (import.meta.main) await main();
