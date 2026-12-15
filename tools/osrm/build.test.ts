import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ROUTED, imageRef, loadSources, type Sources } from './osrm.ts';
import {
  STEPS,
  activeCampuses,
  build,
  check,
  dockerArgs,
  download,
  goldenCheck,
  latestBuild,
  outputLines,
  parseArgs,
  parseMd5,
  pbfDate,
  serveArgs,
  type Fetch,
} from './build.ts';

const sources: Sources = loadSources();
const PBF = Buffer.from('fictitious pbf bytes');
const MD5 = createHash('md5').update(PBF).digest('hex');
const LAST_MODIFIED = 'Mon, 14 Dec 2026 20:21:07 GMT';

const dirs: string[] = [];
function scratch(): string {
  const dir = mkdtempSync(join(tmpdir(), 'osrm-build-'));
  dirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

/** A fake Geofabrik: the extract with its Last-Modified, and the MD5 file beside it. */
function geofabrik(overrides: { md5?: string; pbf?: Response } = {}): Fetch & { calls: string[] } {
  const calls: string[] = [];
  const fetch = ((url: string) => {
    calls.push(url);
    if (url === sources.osm.md5)
      return Promise.resolve(new Response(`${overrides.md5 ?? MD5}  lebanon-latest.osm.pbf\n`));
    if (url === sources.osm.url)
      return Promise.resolve(
        overrides.pbf ?? new Response(PBF, { headers: { 'last-modified': LAST_MODIFIED } }),
      );
    return Promise.resolve(new Response('not found', { status: 404 }));
  }) as Fetch & { calls: string[] };
  fetch.calls = calls;
  return fetch;
}

describe('the download (Geofabrik, MD5-checked)', () => {
  it('names the build after the extract date', () => {
    expect(pbfDate(LAST_MODIFIED)).toBe('20261214');
    expect(() => pbfDate(null)).toThrow(/no Last-Modified/);
    expect(() => pbfDate('yesterday')).toThrow(/no Last-Modified/);
  });

  it('reads the MD5 file', () => {
    expect(parseMd5(`${MD5}  lebanon-latest.osm.pbf\n`)).toBe(MD5);
    expect(parseMd5(`${MD5.toUpperCase()}\n`)).toBe(MD5);
    expect(() => parseMd5('<html>')).toThrow(/not an MD5 file/);
  });

  it('refuses an HTTP error, a declared or streamed size over the cap, and a redirect', async () => {
    const fetch = geofabrik();
    await expect(download(fetch, 'https://download.geofabrik.de/nope', 100)).rejects.toThrow(
      /HTTP 404 from download\.geofabrik\.de/,
    );
    const big = (() =>
      Promise.resolve(
        new Response('x'.repeat(50), { headers: { 'content-length': '50' } }),
      )) as Fetch;
    await expect(download(big, sources.osm.url, 10)).rejects.toThrow(/over 10 bytes/);
    const sneaky = (() => Promise.resolve(new Response('x'.repeat(50)))) as Fetch;
    await expect(download(sneaky, sources.osm.url, 10)).rejects.toThrow(/over 10 bytes/);
    const seen: RequestInit[] = [];
    const spy = ((_url: string, init?: RequestInit) => {
      seen.push(init ?? {});
      return Promise.resolve(new Response('ok'));
    }) as Fetch;
    const got = await download(spy, sources.osm.url, 10);
    expect(got.bytes.toString()).toBe('ok');
    expect(got.lastModified).toBeNull();
    expect(seen[0]?.redirect).toBe('error');
    expect(seen[0]?.signal).toBeInstanceOf(AbortSignal);
  });
});

describe('the build (extract, partition, customize, a trial load)', () => {
  it('runs each tool in the pinned image, offline, unprivileged, on the data folder only', () => {
    expect(
      dockerArgs('img@sha256:x', '/w', '1001:118', ['osrm-partition', '/data/lebanon.osrm']),
    ).toEqual([
      'run',
      '--rm',
      '--network',
      'none',
      '--user',
      '1001:118',
      '--read-only',
      '--cap-drop',
      'ALL',
      '--security-opt',
      'no-new-privileges',
      '--volume',
      '/w:/data',
      'img@sha256:x',
      'osrm-partition',
      '/data/lebanon.osrm',
    ]);
    expect(STEPS('/opt/car.lua')).toEqual([
      ['osrm-extract', '-p', '/opt/car.lua', '/data/lebanon.osm.pbf'],
      ['osrm-partition', '/data/lebanon.osrm'],
      ['osrm-customize', '/data/lebanon.osrm'],
    ]);
  });

  it('downloads, checks the MD5, builds into <out>/<date>/ and writes a manifest', async () => {
    const out = scratch();
    const runs: string[][] = [];
    const result = await build({
      sources,
      out,
      user: '1001:118',
      fetch: geofabrik(),
      run: (cmd, args) => {
        expect(cmd).toBe('docker');
        runs.push(args);
        // The pbf is in the work folder while the tools run, and gone before the trial load.
        const volume = args[args.indexOf('--volume') + 1] ?? '';
        const work = volume.slice(0, volume.lastIndexOf(':'));
        // osrm-extract writes this one file owner-only (seen on v26.11.0).
        if (args.includes('osrm-extract'))
          writeFileSync(join(work, 'lebanon.osrm.fileIndex'), 'x', { mode: 0o700 });
        expect(existsSync(join(work, 'lebanon.osm.pbf'))).toBe(
          args.includes('--trial=1') ? false : true,
        );
      },
    });
    expect(result).toEqual({ date: '20261214', dir: join(out, '20261214') });
    expect(runs.map((args) => args.slice(args.indexOf(imageRef(sources)) + 1))).toEqual([
      ...STEPS('/opt/car.lua'),
      ['osrm-routed', '--algorithm', 'mld', '--trial=1', '/data/lebanon.osrm'],
    ]);
    expect(readdirSync(out)).toEqual(['20261214']);
    // The service runs as nobody: every file readable, the folder searchable.
    expect(statSync(join(out, '20261214', 'lebanon.osrm.fileIndex')).mode & 0o777).toBe(0o644);
    expect(statSync(join(out, '20261214')).mode & 0o777).toBe(0o755);
    expect(JSON.parse(readFileSync(join(out, '20261214', 'manifest.json'), 'utf8'))).toEqual({
      date: '20261214',
      extract: sources.osm.url,
      md5: MD5,
      image: imageRef(sources),
      profile: '/opt/car.lua',
      licence: sources.osm.licence,
    });
  });

  it('refuses an extract whose MD5 does not match, before any tool runs', async () => {
    const out = scratch();
    let ran = false;
    await expect(
      build({
        sources,
        out,
        user: '0:0',
        fetch: geofabrik({ md5: 'f'.repeat(32) }),
        run: () => {
          ran = true;
        },
      }),
    ).rejects.toThrow(/MD5 mismatch/);
    expect(ran).toBe(false);
    expect(readdirSync(out)).toEqual([]);
  });

  it('refuses to overwrite a build of the same date and leaves no work folder after a failed tool', async () => {
    const out = scratch();
    mkdirSync(join(out, '20261214'));
    await expect(
      build({ sources, out, user: '0:0', fetch: geofabrik(), run: () => undefined }),
    ).rejects.toThrow(/already holds 20261214/);
    const again = scratch();
    await expect(
      build({
        sources,
        out: again,
        user: '0:0',
        fetch: geofabrik(),
        run: () => {
          throw new Error('osrm-extract exited 1');
        },
      }),
    ).rejects.toThrow(/osrm-extract exited 1/);
    expect(readdirSync(again)).toEqual([]);
  });

  it('finds the newest build folder', () => {
    const out = scratch();
    expect(() => latestBuild(out)).toThrow(/no build/);
    for (const name of ['20261101', '20261214', '.work-20261215', 'notes'])
      mkdirSync(join(out, name));
    expect(latestBuild(out)).toBe(join(out, '20261214'));
  });

  it('prints the step outputs for GitHub Actions', () => {
    expect(outputLines({ date: '20261214', dir: '/r/osrm/20261214' })).toBe(
      'date=20261214\ndir=/r/osrm/20261214\n',
    );
  });
});

describe('the golden check (01 §9.1, 04 §3.1)', () => {
  const campuses = activeCampuses();

  it('reads the active campuses of the design list', () => {
    expect(campuses.map((campus) => campus.code)).toContain('CST');
    expect(campuses.length).toBeGreaterThanOrEqual(9);
  });

  /** A fake OSRM: routes of a fixed length, snaps at a fixed distance. */
  function osrm(routeM: number, snapM: number, code = 'Ok') {
    const paths: string[] = [];
    const query = (path: string): Promise<unknown> => {
      paths.push(path);
      if (path.startsWith('/route/'))
        return Promise.resolve({ code, routes: [{ distance: routeM }] });
      return Promise.resolve({ code, waypoints: [{ distance: snapM }] });
    };
    return { paths, query };
  }

  it('passes when every golden route is in range and every campus snaps close', async () => {
    const fake = osrm(20_000, 30);
    expect(await goldenCheck(sources, campuses.slice(0, 1), fake.query)).toEqual([
      'Dora to CST: 20000 m, expected 8000-11000 m',
    ]);
    const dora = osrm(9_400, 30);
    expect(
      await goldenCheck(
        { ...sources, golden: sources.golden.slice(1) },
        campuses.slice(0, 1),
        dora.query,
      ),
    ).toEqual([]);
    expect(dora.paths).toEqual([
      '/route/v1/driving/35.548,33.897;35.562,33.866?overview=false',
      `/nearest/v1/driving/${String(campuses[0]?.lon)},${String(campuses[0]?.lat)}?number=1`,
    ]);
  });

  it('reports a far snap, an OSRM error code and a malformed answer', async () => {
    const one = campuses.slice(0, 1);
    const code = one[0]?.code ?? '';
    expect(await goldenCheck({ ...sources, golden: [] }, one, osrm(0, 900).query)).toEqual([
      `${code}: snaps 900 m away, over 500 m`,
    ]);
    expect(
      await goldenCheck(
        { ...sources, golden: sources.golden.slice(1) },
        one,
        osrm(0, 0, 'NoRoute').query,
      ),
    ).toEqual(['Dora to CST: OSRM answered NoRoute', `${code}: OSRM answered NoRoute`]);
    const junk = (): Promise<unknown> => Promise.resolve({ code: 'Ok' });
    expect(await goldenCheck({ ...sources, golden: sources.golden.slice(1) }, one, junk)).toEqual([
      'Dora to CST: no distance in the answer',
      `${code}: no distance in the answer`,
    ]);
  });
});

describe('the check server (--check)', () => {
  it('serves the compose command on loopback only, the graph read-only', () => {
    const args = serveArgs('img@sha256:x', '/b/20261214', '1001:118', 'osrm-check-1', 5999);
    expect(args.slice(0, 7)).toEqual([
      'run',
      '--detach',
      '--name',
      'osrm-check-1',
      '--publish',
      '127.0.0.1:5999:5000',
      '--user',
    ]);
    expect(args).toContain('--read-only');
    expect(args).toContain('/b/20261214:/data:ro');
    expect(args.slice(args.indexOf('img@sha256:x') + 1)).toEqual([...ROUTED]);
  });

  it('waits for the server, runs the golden check and always removes the server', async () => {
    const runs: string[][] = [];
    const urls: string[] = [];
    let down = 2;
    const fetch = ((url: string) => {
      urls.push(url);
      if (down > 0) {
        down -= 1;
        return Promise.reject(new Error('connection refused'));
      }
      return Promise.resolve(
        Response.json(
          url.includes('/route/')
            ? { code: 'Ok', routes: [{ distance: 9_400 }] }
            : { code: 'Ok', waypoints: [{ distance: 12 }] },
        ),
      );
    }) as Fetch;
    const findings = await check({
      sources: { ...sources, golden: sources.golden.slice(1) },
      campuses: [{ code: 'CST', lat: 33.8653638, lon: 35.5635492 }],
      dir: '/b/20261214',
      user: '0:0',
      run: (_cmd, args) => runs.push(args),
      fetch,
      pause: () => Promise.resolve(),
    });
    expect(findings).toEqual([]);
    expect(urls.every((url) => url.startsWith('http://127.0.0.1:5999/'))).toBe(true);
    expect(urls).toHaveLength(5);
    expect(runs.at(-1)).toEqual(['rm', '--force', `osrm-check-${String(process.pid)}`]);

    const removed: string[][] = [];
    const never = (() => Promise.reject(new Error('connection refused'))) as Fetch;
    await expect(
      check({
        sources,
        campuses: [],
        dir: '/b',
        user: '0:0',
        run: (_c, args) => removed.push(args),
        fetch: never,
        tries: 2,
        pause: () => Promise.resolve(),
      }),
    ).rejects.toThrow(/connection refused/);
    expect(removed.at(-1)?.[0]).toBe('rm');

    // A failed `docker run` (a busy port) can leave a created container: it is removed too, and a failed
    // removal does not hide the first error.
    const calls: string[] = [];
    await expect(
      check({
        sources,
        campuses: [],
        dir: '/b',
        user: '0:0',
        run: (_c, args) => {
          calls.push(args[0] ?? '');
          throw new Error(args[0] === 'run' ? 'port is already allocated' : 'no such container');
        },
        fetch: never,
        pause: () => Promise.resolve(),
      }),
    ).rejects.toThrow(/port is already allocated/);
    expect(calls).toEqual(['run', 'rm']);
  });
});

describe('the command line', () => {
  it('builds into --out or checks a folder, and nothing else', () => {
    expect(parseArgs(['--out', 'x'])).toEqual({ mode: 'build', out: 'x' });
    expect(parseArgs(['--check', 'x/20261214'])).toEqual({ mode: 'check', dir: 'x/20261214' });
    expect(parseArgs(['--check-latest', 'x'])).toEqual({ mode: 'check-latest', out: 'x' });
    expect(() => parseArgs([])).toThrow(/usage/);
    expect(() => parseArgs(['--out'])).toThrow(/usage/);
    expect(() => parseArgs(['--pbf', 'x'])).toThrow(/usage/);
  });
});
