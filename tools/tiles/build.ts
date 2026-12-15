// Builds the self-hosted map files (B14a; design 01 §9.3, 07 §6.1, §6.5): `lebanon-<date>.pmtiles` in the
// OpenMapTiles schema, made by Planetiler from Geofabrik's Lebanon extract (the whole country, so every campus),
// with the Noto Sans glyphs and OpenFreeMap's `ofm_f384` sprite that the `cousj-light` style asks for. The folder
// it writes is what a host serves under `tiles.<domain>/` (01 §5.4.2): the archive, `fonts/<fontstack>/<range>.pbf`
// and `sprites/ofm_f384/ofm*.{json,png}`, plus `sources/`, Planetiler's download cache, which is not served.
// Every input this tool fetches is checked before it is used (tools/tiles/sources.json): glyphs and sprite by SHA-256,
// the extract by Geofabrik's MD5 file (same origin, so it catches corruption, not a forged host), Planetiler by image
// digest. Planetiler's own reference downloads (water, lakes, Natural Earth) change upstream and are not pinned. The archive is refused unless its bounds hold every campus.
// Usage: node tools/tiles/build.ts [--out <folder>]   (default .tiles/ at the repository root; needs Docker; --out is
//        read from the current folder)
//        node tools/tiles/build.ts --settings <https origin> [--date <yyyymmdd>]   (prints the map.* values)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  readSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { extractZip } from '../ci/fetch-tool.ts';

export const SOURCES = 'tools/tiles/sources.json';
export const CAMPUSES = 'docs/design/campuses.json';
export const DEFAULT_OUT = '.tiles';

export interface Sources {
  planetiler: { image: string; version: string; digest: string; licence: string; source: string };
  osm: { url: string; md5: string; licence: string };
  glyphs: { url: string; sha256: string; fontstacks: string[]; licence: string };
  sprite: { base: string; folder: string; files: Record<string, string>; licence: string };
}

export interface Campus {
  code: string;
  lat: number;
  lon: number;
}

export type Fetch = (url: string) => Promise<Response>;

/** MapLibre's 256 glyph ranges: 0-255 … 65280-65535. */
export const RANGES: readonly string[] = Array.from(
  { length: 256 },
  (_, i) => `${String(i * 256)}-${String(i * 256 + 255)}`,
);

const DATE = /^\d{8}$/;
const HEX64 = /^[0-9a-f]{64}$/;
const PLAIN = /^[\w@.-]+$/;
const FONT = /^[\w ]+$/;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isHttps = (value: unknown): boolean =>
  typeof value === 'string' && /^https:\/\/[\w.-]+\//.test(value);

/** What is wrong with the pins; an empty list means every download is checked before use. */
export function checkSources(doc: unknown): string[] {
  if (!isObject(doc)) return ['sources.json must be an object'];
  const problems: string[] = [];
  for (const key of ['planetiler', 'osm', 'glyphs', 'sprite'])
    if (!isObject(doc[key])) problems.push(`${key} must be an object`);
  if (problems.length > 0) return problems;
  const [planetiler, osm, glyphs, sprite] = ['planetiler', 'osm', 'glyphs', 'sprite'].map(
    (key) => doc[key] as Record<string, unknown>,
  ) as [
    Record<string, unknown>,
    Record<string, unknown>,
    Record<string, unknown>,
    Record<string, unknown>,
  ];
  if (
    typeof planetiler['digest'] !== 'string' ||
    !/^sha256:[0-9a-f]{64}$/.test(planetiler['digest'])
  )
    problems.push('planetiler.digest must be sha256:<64 hex>');
  if (typeof planetiler['version'] !== 'string' || !/^\d+\.\d+\.\d+$/.test(planetiler['version']))
    problems.push('planetiler.version must be x.y.z');
  for (const [name, value] of [
    ['osm.url', osm['url']],
    ['osm.md5', osm['md5']],
    ['glyphs.url', glyphs['url']],
    ['sprite.base', sprite['base']],
  ] as const)
    if (!isHttps(value)) problems.push(`${name} must be an https URL`);
  if (typeof glyphs['sha256'] !== 'string' || !HEX64.test(glyphs['sha256']))
    problems.push('glyphs.sha256 must be 64 hex');
  const stacks = glyphs['fontstacks'];
  if (!Array.isArray(stacks) || stacks.length === 0)
    problems.push('glyphs.fontstacks must be a list');
  else
    for (const stack of stacks)
      if (typeof stack !== 'string' || !FONT.test(stack))
        problems.push(`glyphs.fontstacks: ${JSON.stringify(stack)} is not a plain font name`);
  if (
    typeof sprite['folder'] !== 'string' ||
    !PLAIN.test(sprite['folder']) ||
    sprite['folder'].startsWith('.')
  )
    problems.push('sprite.folder must be a plain name');
  const files = sprite['files'];
  if (!isObject(files) || Object.keys(files).length === 0)
    problems.push('sprite.files must be a mapping');
  else
    for (const [name, hash] of Object.entries(files)) {
      if (!PLAIN.test(name) || name.startsWith('.'))
        problems.push(`sprite.files: ${JSON.stringify(name)} is not a plain file name`);
      if (typeof hash !== 'string' || !HEX64.test(hash))
        problems.push(`sprite.files: ${JSON.stringify(name)} needs a SHA-256`);
    }
  return problems;
}

export function readSources(): Sources {
  const doc: unknown = JSON.parse(readFileSync(join(repoRoot, SOURCES), 'utf8'));
  const problems = checkSources(doc);
  if (problems.length > 0) throw new Error(`${SOURCES}: ${problems.join('; ')}`);
  return doc as Sources;
}

/** The campuses of the design list (a build-time check only: the app reads the campuses table). */
export function campusPoints(): Campus[] {
  const doc = JSON.parse(readFileSync(join(repoRoot, CAMPUSES), 'utf8')) as {
    campuses: { code: string; lat: number; lon: number }[];
  };
  return doc.campuses.map(({ code, lat, lon }) => ({ code, lat, lon }));
}

/** The extract's date, yyyymmdd in UTC, from Geofabrik's Last-Modified header. */
export function pbfDate(lastModified: string | null): string {
  const time = lastModified === null ? Number.NaN : Date.parse(lastModified);
  if (Number.isNaN(time)) throw new Error('the extract came with no Last-Modified date');
  return new Date(time).toISOString().slice(0, 10).replaceAll('-', '');
}

/** The hash in an `<md5>  <file name>` line. */
export function md5Of(text: string): string {
  const match = /^([0-9a-f]{32})\s/.exec(text);
  if (match?.[1] === undefined) throw new Error('the MD5 answer is not an MD5 file');
  return match[1];
}

/** `docker run` for Planetiler: by digest, one bind mount, a fixed argument list (no shell). */
export function planetilerArgs(sources: Sources, out: string, date: string): string[] {
  if (!DATE.test(date)) throw new Error(`the date ${date} is not yyyymmdd`);
  // --mount splits its value on commas, so a comma in the folder would add mount options of its own.
  if (out.includes(','))
    throw new Error(`the output folder ${out} holds a comma, which --mount cannot take`);
  return [
    'run',
    '--rm',
    '--mount',
    `type=bind,source=${out},target=/data`,
    '--env',
    'JAVA_TOOL_OPTIONS=-Xmx2g',
    `${sources.planetiler.image}@${sources.planetiler.digest}`,
    'openmaptiles',
    `--osm-path=/data/sources/lebanon-${date}.osm.pbf`,
    '--download',
    '--download-dir=/data/sources',
    '--tmpdir=/data/tmp',
    `--output=/data/lebanon-${date}.pmtiles`,
    '--force',
  ];
}

/** The zip members of the glyphs, one per font and range. */
export function glyphMembers(fontstacks: readonly string[]): string[] {
  return fontstacks.flatMap((stack) => RANGES.map((range) => `${stack}/${range}.pbf`));
}

/** The four public settings a host serving this folder at `origin` sets (07 §6.5; 01 §6.1 C4). */
export function settingsFor(origin: string, date: string): Record<string, string> {
  const base = origin.replace(/\/$/, '');
  if (!/^https:\/\/[\w.-]+$/.test(base)) throw new Error(`${origin} is not an https origin`);
  return {
    'map.tiles_source': 'self',
    'map.tiles_url': `pmtiles://${base}/lebanon-${date}.pmtiles`,
    'map.glyphs_url': `${base}/fonts`,
    'map.sprite_url': `${base}/sprites/ofm_f384/ofm`,
  };
}

/** What is wrong with a PMTiles archive's header: the format, v3, and bounds holding every campus. */
export function checkPmtilesHeader(head: Uint8Array, campuses: readonly Campus[]): string[] {
  const bytes = Buffer.from(head.buffer, head.byteOffset, head.byteLength);
  if (bytes.length < 127 || bytes.toString('latin1', 0, 7) !== 'PMTiles')
    return ['not a PMTiles archive'];
  const version = bytes.readUInt8(7);
  if (version !== 3) return [`PMTiles version ${String(version)}, expected 3`];
  const [west, south, east, north] = [102, 106, 110, 114].map(
    (at) => bytes.readInt32LE(at) / 1e7,
  ) as [number, number, number, number];
  return campuses
    .filter(({ lat, lon }) => lon < west || lon > east || lat < south || lat > north)
    .map(
      ({ code, lat, lon }) =>
        `campus ${code} (${String(lat)}, ${String(lon)}) is outside the archive bounds`,
    );
}

const hex = (algorithm: 'md5' | 'sha256', bytes: Uint8Array): string =>
  createHash(algorithm).update(bytes).digest('hex');

async function download(
  fetch: Fetch,
  url: string,
): Promise<{ bytes: Uint8Array; lastModified: string | null }> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${String(response.status)}`);
  return {
    bytes: new Uint8Array(await response.arrayBuffer()),
    lastModified: response.headers.get('last-modified'),
  };
}

function checkSha256(bytes: Uint8Array, expected: string, name: string): void {
  if (hex('sha256', bytes) !== expected) throw new Error(`${name} fails its SHA-256 check`);
}

/** Writes through a temporary name, so a killed run never leaves a half file under the real one. */
function writeAtomic(path: string, bytes: Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(`${path}.part`, bytes);
  renameSync(`${path}.part`, path);
}

export interface BuildOptions {
  out: string;
  sources: Sources;
  fetch: Fetch;
  /** Runs `docker` with these arguments; Planetiler writes the archive into `out`. */
  run: (args: string[]) => void;
  campuses: readonly Campus[];
}

/** Downloads and checks every input, runs Planetiler and checks its archive. */
export async function buildTiles(
  options: BuildOptions,
): Promise<{ date: string; archive: string }> {
  const { out, sources, fetch, run, campuses } = options;

  const pbf = await download(fetch, sources.osm.url);
  const md5 = md5Of(new TextDecoder().decode((await download(fetch, sources.osm.md5)).bytes));
  if (hex('md5', pbf.bytes) !== md5) throw new Error('lebanon-latest.osm.pbf fails its MD5 check');
  const date = pbfDate(pbf.lastModified);
  writeAtomic(join(out, 'sources', `lebanon-${date}.osm.pbf`), pbf.bytes);

  const glyphs = (await download(fetch, sources.glyphs.url)).bytes;
  checkSha256(glyphs, sources.glyphs.sha256, 'noto-sans.zip');
  const fonts = join(out, 'fonts');
  for (const member of glyphMembers(sources.glyphs.fontstacks))
    extractZip(glyphs, member, fonts, (path, bytes) => {
      writeAtomic(path, bytes);
    });

  for (const [name, sha256] of Object.entries(sources.sprite.files)) {
    const bytes = (await download(fetch, `${sources.sprite.base}${name}`)).bytes;
    checkSha256(bytes, sha256, name);
    writeAtomic(join(out, 'sprites', sources.sprite.folder, name), bytes);
  }

  const archive = join(out, `lebanon-${date}.pmtiles`);
  const args = planetilerArgs(sources, out, date);
  // An archive left by an earlier run the same day must not pass for this run's.
  rmSync(archive, { force: true });
  run(args);
  if (!existsSync(archive)) throw new Error(`Planetiler wrote no lebanon-${date}.pmtiles`);
  const head = Buffer.alloc(127);
  const fd = openSync(archive, 'r');
  try {
    readSync(fd, head, 0, 127, 0);
  } finally {
    closeSync(fd);
  }
  const problems = checkPmtilesHeader(head, campuses);
  if (problems.length > 0) throw new Error(problems.join('; '));
  return { date, archive };
}

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const option = (name: string): string | undefined => {
    const at = args.indexOf(name);
    if (at < 0) return undefined;
    const value = args[at + 1];
    if (value === undefined || value.startsWith('--')) throw new Error(`${name} needs a value`);
    return value;
  };
  const origin = option('--settings');
  if (origin !== undefined) {
    const date = option('--date') ?? new Date().toISOString().slice(0, 10).replaceAll('-', '');
    console.log(JSON.stringify(settingsFor(origin, date), null, 2));
    return;
  }
  const out = resolve(option('--out') ?? join(repoRoot, DEFAULT_OUT));
  const { date, archive } = await buildTiles({
    out,
    sources: readSources(),
    fetch: (url) =>
      globalThis.fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(10 * 60 * 1000) }),
    run: (dockerArgs) => execFileSync('docker', dockerArgs, { stdio: 'inherit' }),
    campuses: campusPoints(),
  });
  console.log(`tiles: wrote ${archive}, the fonts and the sprite under ${out}`);
  console.log(
    `tiles: the host's settings: node tools/tiles/build.ts --settings https://tiles.<domain> --date ${date}`,
  );
}

/* v8 ignore next -- @preserve */
if (import.meta.main) await main();
