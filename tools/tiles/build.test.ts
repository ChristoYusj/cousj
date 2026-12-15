// B14a part 2: `pnpm tiles:build` (design 01 §9.3, 07 §6.1, §6.5). It downloads the Lebanon extract (checked by
// Geofabrik's MD5), the Noto Sans glyphs and the OpenFreeMap sprite (checked by SHA-256), runs Planetiler by image
// digest into `lebanon-<date>.pmtiles` in the OpenMapTiles schema, and refuses an archive whose bounds miss a campus.
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import {
  RANGES,
  buildTiles,
  campusPoints,
  checkPmtilesHeader,
  checkSources,
  glyphMembers,
  md5Of,
  pbfDate,
  planetilerArgs,
  readSources,
  settingsFor,
} from './build.ts';
import type { Fetch, Sources } from './build.ts';

const sources = readSources();
const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');
const md5 = (bytes: Uint8Array): string => createHash('md5').update(bytes).digest('hex');

/** A .zip of stored members, enough for the glyph extraction. */
function storedZip(members: Record<string, string>): Uint8Array {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(members)) {
    const data = Buffer.from(text);
    const nameBytes = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt32LE(crc32(data), 14);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt32LE(crc32(data), 16);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBytes.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBytes, data);
    centrals.push(central, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(Object.keys(members).length, 8);
  end.writeUInt16LE(Object.keys(members).length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** A PMTiles v3 header (127 bytes) with the given bounds, in degrees. */
function pmtilesHeader(west: number, south: number, east: number, north: number): Uint8Array {
  const header = Buffer.alloc(127);
  header.write('PMTiles', 0, 'latin1');
  header.writeUInt8(3, 7);
  header.writeInt32LE(Math.round(west * 1e7), 102);
  header.writeInt32LE(Math.round(south * 1e7), 106);
  header.writeInt32LE(Math.round(east * 1e7), 110);
  header.writeInt32LE(Math.round(north * 1e7), 114);
  return header;
}

const LEBANON: [number, number, number, number] = [35.09, 33.04, 36.63, 34.7];
const campuses = campusPoints();

describe('the pinned sources (01 §9.3)', () => {
  it('pins Planetiler by digest, the glyphs and the sprite by SHA-256, the extract by its MD5 file', () => {
    expect(checkSources(sources)).toEqual([]);
    expect(sources.planetiler.digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(sources.glyphs.fontstacks).toEqual([
      'Noto Sans Regular',
      'Noto Sans Italic',
      'Noto Sans Bold',
    ]);
  });

  it('names every font the bundled style asks for, and no other', () => {
    const style = JSON.parse(
      readFileSync(
        join(import.meta.dirname, '../../apps/mobile/assets/map/cousj-light.json'),
        'utf8',
      ),
    ) as { layers: { layout?: { 'text-font'?: string[] } }[] };
    const used = new Set(style.layers.flatMap((l) => l.layout?.['text-font'] ?? []));
    expect([...used].sort()).toEqual([...sources.glyphs.fontstacks].sort());
  });

  it('refuses a pin that is not one', () => {
    const bad = structuredClone(sources) as unknown as Record<string, unknown>;
    Object.assign(bad, {
      planetiler: { ...sources.planetiler, digest: 'latest', version: '1' },
      osm: { ...sources.osm, url: 'http://download.geofabrik.de/asia/lebanon-latest.osm.pbf' },
      glyphs: { ...sources.glyphs, sha256: 'abc', fontstacks: ['../etc'] },
      sprite: { ...sources.sprite, files: { '../ofm.json': 'x' }, folder: 'a/b' },
    });
    expect(checkSources(bad)).toEqual([
      'planetiler.digest must be sha256:<64 hex>',
      'planetiler.version must be x.y.z',
      'osm.url must be an https URL',
      'glyphs.sha256 must be 64 hex',
      'glyphs.fontstacks: "../etc" is not a plain font name',
      'sprite.folder must be a plain name',
      'sprite.files: "../ofm.json" is not a plain file name',
      'sprite.files: "../ofm.json" needs a SHA-256',
    ]);
    expect(checkSources(null)).toEqual(['sources.json must be an object']);
    expect(checkSources({})).toContain('planetiler must be an object');
  });
});

describe('the build steps', () => {
  it('names the archive after the extract date Geofabrik sends', () => {
    expect(pbfDate('Mon, 14 Dec 2026 21:21:47 GMT')).toBe('20261214');
    expect(() => pbfDate(null)).toThrow('no Last-Modified');
    expect(() => pbfDate('yesterday')).toThrow('no Last-Modified');
  });

  it('reads the MD5 from the file Geofabrik publishes', () => {
    expect(md5Of('3f0c6b2b07d3fd6b0dc8d07c8f9d3c5a  lebanon-latest.osm.pbf\n')).toBe(
      '3f0c6b2b07d3fd6b0dc8d07c8f9d3c5a',
    );
    expect(() => md5Of('<html>')).toThrow('not an MD5 file');
  });

  it('runs Planetiler by digest, in the OpenMapTiles schema, on the checked extract, with no shell', () => {
    const args = planetilerArgs(sources, '/work/tiles', '20261214');
    expect(args.slice(0, 2)).toEqual(['run', '--rm']);
    expect(args).toContain('type=bind,source=/work/tiles,target=/data');
    expect(args).toContain(`${sources.planetiler.image}@${sources.planetiler.digest}`);
    const profile = args.indexOf('openmaptiles');
    expect(args[profile - 1]).toBe(`${sources.planetiler.image}@${sources.planetiler.digest}`);
    expect(args.slice(profile + 1)).toEqual([
      '--osm-path=/data/sources/lebanon-20261214.osm.pbf',
      '--download',
      '--download-dir=/data/sources',
      '--tmpdir=/data/tmp',
      '--output=/data/lebanon-20261214.pmtiles',
      '--force',
    ]);
    expect(() => planetilerArgs(sources, '/work', '2026-12-14')).toThrow('date');
    expect(() => planetilerArgs(sources, '/work/a,readonly', '20261214')).toThrow('comma');
  });

  it('extracts every glyph range of each font, and nothing else', () => {
    expect(RANGES).toHaveLength(256);
    expect(RANGES[0]).toBe('0-255');
    expect(RANGES.at(-1)).toBe('65280-65535');
    const members = glyphMembers(['Noto Sans Bold']);
    expect(members).toHaveLength(256);
    expect(members[1]).toBe('Noto Sans Bold/256-511.pbf');
  });

  it('gives the host its four map settings (07 §6.5)', () => {
    expect(settingsFor('https://tiles.cousj-staging.duckdns.org', '20261214')).toEqual({
      'map.tiles_source': 'self',
      'map.tiles_url': 'pmtiles://https://tiles.cousj-staging.duckdns.org/lebanon-20261214.pmtiles',
      'map.glyphs_url': 'https://tiles.cousj-staging.duckdns.org/fonts',
      'map.sprite_url': 'https://tiles.cousj-staging.duckdns.org/sprites/ofm_f384/ofm',
    });
    expect(() => settingsFor('http://tiles.example.test/', '20261214')).toThrow('https origin');
    expect(() => settingsFor('https://tiles.example.test/x', '20261214')).toThrow('https origin');
  });
});

describe('the archive check (B14 Done when: every campus on the map)', () => {
  it('passes a v3 archive whose bounds hold every campus', () => {
    expect(campuses.length).toBeGreaterThan(0);
    expect(checkPmtilesHeader(pmtilesHeader(...LEBANON), campuses)).toEqual([]);
  });

  it('refuses another format, another version, or bounds that miss a campus', () => {
    expect(checkPmtilesHeader(Buffer.from('SQLite format 3\0'), campuses)).toEqual([
      'not a PMTiles archive',
    ]);
    const v2 = Buffer.from(pmtilesHeader(...LEBANON));
    v2.writeUInt8(2, 7);
    expect(checkPmtilesHeader(v2, campuses)).toEqual(['PMTiles version 2, expected 3']);
    const north = checkPmtilesHeader(pmtilesHeader(35.09, 33.9, 36.63, 34.7), campuses);
    expect(north.length).toBeGreaterThan(0);
    expect(north[0]).toMatch(/^campus \w+ .* is outside the archive bounds$/);
  });
});

describe('buildTiles, end to end with fakes', () => {
  const dirs: string[] = [];
  afterEach(() => {
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  const pbf = Buffer.from('fake extract');
  const glyphZip = storedZip(
    Object.fromEntries(
      sources.glyphs.fontstacks.flatMap((stack) =>
        RANGES.map((range) => [`${stack}/${range}.pbf`, `${stack} ${range}`]),
      ),
    ),
  );
  const spriteBytes = (name: string): Uint8Array => Buffer.from(`sprite ${name}`);

  function fixture(): { sources: Sources; fetch: Fetch; asked: string[] } {
    const pinned = structuredClone(sources);
    pinned.glyphs.sha256 = sha256(glyphZip);
    for (const name of Object.keys(pinned.sprite.files))
      pinned.sprite.files[name] = sha256(spriteBytes(name));
    const asked: string[] = [];
    const fetch: Fetch = (url) => {
      asked.push(url);
      const answer = (body: Uint8Array | string, lastModified?: string) =>
        Promise.resolve(
          new Response(typeof body === 'string' ? body : Buffer.from(body), {
            status: 200,
            headers: lastModified === undefined ? {} : { 'last-modified': lastModified },
          }),
        );
      if (url === pinned.osm.url) return answer(pbf, 'Mon, 14 Dec 2026 21:21:47 GMT');
      if (url === pinned.osm.md5) return answer(`${md5(pbf)}  lebanon-latest.osm.pbf\n`);
      if (url === pinned.glyphs.url) return answer(glyphZip);
      const sprite = url.slice(pinned.sprite.base.length);
      if (url.startsWith(pinned.sprite.base)) return answer(spriteBytes(sprite));
      return Promise.resolve(new Response('not found', { status: 404 }));
    };
    return { sources: pinned, fetch, asked };
  }

  /** A Planetiler stand-in that writes the given archive header where Planetiler would. */
  const writes = (out: string, header: Uint8Array) => (): void => {
    writeFileSync(join(out, 'lebanon-20261214.pmtiles'), header);
  };

  const outDir = (): string => {
    const dir = mkdtempSync(join(tmpdir(), 'tiles-'));
    dirs.push(dir);
    return dir;
  };

  it('downloads, checks, runs Planetiler and checks the archive', async () => {
    const { sources: pinned, fetch } = fixture();
    const out = outDir();
    const runs: string[][] = [];
    const result = await buildTiles({
      out,
      sources: pinned,
      fetch,
      run: (args) => {
        runs.push(args);
        writes(out, pmtilesHeader(...LEBANON))();
      },
      campuses,
    });
    expect(result).toEqual({ date: '20261214', archive: join(out, 'lebanon-20261214.pmtiles') });
    expect(runs).toEqual([planetilerArgs(pinned, out, '20261214')]);
    expect(readFileSync(join(out, 'sources', 'lebanon-20261214.osm.pbf'))).toEqual(pbf);
    expect(readdirSync(join(out, 'fonts')).sort()).toEqual([...pinned.glyphs.fontstacks].sort());
    expect(readdirSync(join(out, 'fonts', 'Noto Sans Italic'))).toHaveLength(256);
    expect(readFileSync(join(out, 'fonts', 'Noto Sans Bold', '0-255.pbf'), 'utf8')).toBe(
      'Noto Sans Bold 0-255',
    );
    expect(readdirSync(join(out, 'sprites', 'ofm_f384')).sort()).toEqual(
      Object.keys(pinned.sprite.files).sort(),
    );
  });

  it('refuses an extract whose MD5 differs, before Planetiler runs', async () => {
    const { sources: pinned, fetch } = fixture();
    const lying: Fetch = (url) =>
      url === pinned.osm.md5
        ? Promise.resolve(new Response(`${'0'.repeat(32)}  lebanon-latest.osm.pbf\n`))
        : fetch(url);
    let ran = false;
    await expect(
      buildTiles({
        out: outDir(),
        sources: pinned,
        fetch: lying,
        run: () => {
          ran = true;
        },
        campuses,
      }),
    ).rejects.toThrow('lebanon-latest.osm.pbf fails its MD5');
    expect(ran).toBe(false);
  });

  it('refuses glyphs or a sprite whose SHA-256 differs', async () => {
    const { sources: pinned, fetch } = fixture();
    pinned.glyphs.sha256 = '0'.repeat(64);
    const run = (): void => undefined;
    await expect(
      buildTiles({ out: outDir(), sources: pinned, fetch, run, campuses }),
    ).rejects.toThrow('noto-sans.zip fails its SHA-256');
    const second = fixture();
    second.sources.sprite.files['ofm@2x.png'] = '0'.repeat(64);
    await expect(
      buildTiles({ out: outDir(), sources: second.sources, fetch: second.fetch, run, campuses }),
    ).rejects.toThrow('ofm@2x.png fails its SHA-256');
  });

  it('refuses a failed download and an archive that misses a campus', async () => {
    const { sources: pinned, fetch } = fixture();
    const broken: Fetch = (url) =>
      url === pinned.glyphs.url
        ? Promise.resolve(new Response('gone', { status: 503 }))
        : fetch(url);
    const first = outDir();
    await expect(
      buildTiles({
        out: first,
        sources: pinned,
        fetch: broken,
        run: writes(first, pmtilesHeader(...LEBANON)),
        campuses,
      }),
    ).rejects.toThrow(`${pinned.glyphs.url}: HTTP 503`);
    const second = outDir();
    await expect(
      buildTiles({
        out: second,
        sources: pinned,
        fetch,
        run: writes(second, pmtilesHeader(35.09, 33.9, 36.63, 34.7)),
        campuses,
      }),
    ).rejects.toThrow('is outside the archive bounds');
    const third = outDir();
    // a good archive left by an earlier run the same day does not pass for this run's
    writeFileSync(join(third, 'lebanon-20261214.pmtiles'), pmtilesHeader(...LEBANON));
    await expect(
      buildTiles({ out: third, sources: pinned, fetch, run: () => undefined, campuses }),
    ).rejects.toThrow('Planetiler wrote no lebanon-20261214.pmtiles');
  });
});
