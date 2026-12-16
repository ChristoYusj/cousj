import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type * as Fs from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { crc32, deflateRawSync, gzipSync } from 'node:zlib';
import {
  type Asset,
  checkVersions,
  extractTarGz,
  extractZip,
  imageRef,
  imageVersion,
  archiveCopy,
  install,
  pinFindings,
  RETRY_DELAYS_MS,
  selectAsset,
  sha256Hex,
  sharedToolDir,
  toolsBinDir,
  toolVersion,
} from './fetch-tool.ts';

// Check of review round 2 (B02a setup-tools): rmSync is the real one, wrapped so that one test can make a
// clean-up fail (a Windows file lock), as doctor.test.ts wraps execSync.
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof Fs>();
  return { ...actual, rmSync: vi.fn(actual.rmSync) };
});

const real: unknown = JSON.parse(
  readFileSync(fileURLToPath(new URL('./versions.json', import.meta.url)), 'utf8'),
);

const sha = 'a'.repeat(64);
const doc = (asset: Record<string, unknown>, version = '1.2.3'): unknown => ({
  version: 1,
  binaries: {
    tool: {
      version,
      licence: 'MIT',
      source: 'https://github.com/owner/tool',
      assets: {
        'linux-x64': {
          url: `https://github.com/owner/tool/releases/download/v${version}/tool_${version}_linux_x64.tar.gz`,
          sha256: sha,
          archive: 'tar.gz',
          bin: 'tool',
          ...asset,
        },
      },
    },
  },
});

describe('checkVersions (design 09 §5.11: tools by version with a SHA-256 check)', () => {
  it('accepts the real tools/ci/versions.json', () => {
    expect(checkVersions(real)).toEqual([]);
  });

  it('pins gitleaks, actionlint and zizmor for the Linux runner', () => {
    for (const name of ['gitleaks', 'actionlint', 'zizmor']) {
      expect(selectAsset(real, name, 'linux-x64')?.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('accepts a well-formed entry', () => {
    expect(checkVersions(doc({}))).toEqual([]);
  });

  it('refuses a download that is not an https GitHub release asset', () => {
    expect(
      checkVersions(doc({ url: 'http://github.com/owner/tool/releases/download/v1.2.3/t' })),
    ).toEqual(['tool linux-x64: url must be an https GitHub release download']);
    expect(
      checkVersions(doc({ url: 'https://example.com/releases/download/v1.2.3/t' })),
    ).toHaveLength(1);
  });

  it('refuses a url that does not name the pinned version', () => {
    expect(
      checkVersions(
        doc({ url: 'https://github.com/owner/tool/releases/download/v9.9.9/tool.tar.gz' }),
      ),
    ).toEqual(['tool linux-x64: url does not contain the version 1.2.3']);
  });

  it('refuses a malformed sha256, an unknown archive type or a binary name with a path', () => {
    expect(checkVersions(doc({ sha256: 'ABC' }))).toEqual([
      'tool linux-x64: sha256 must be 64 lowercase hex characters',
    ]);
    // B13b: zip became a known archive type (Deno ships zips), so the unknown type here is rar.
    expect(checkVersions(doc({ archive: 'rar' }))).toEqual([
      'tool linux-x64: archive must be tar.gz, zip or none',
    ]);
    expect(checkVersions(doc({ bin: '../tool' }))).toEqual([
      'tool linux-x64: bin must be a plain file name',
    ]);
  });

  it('refuses another file version or a missing binaries map', () => {
    expect(checkVersions({ version: 2, binaries: {} })).toEqual([
      'versions.json: version must be 1',
    ]);
    expect(checkVersions({ version: 1 })).toEqual(['versions.json: binaries must be a mapping']);
  });
});

describe('selectAsset', () => {
  it('returns the asset of the platform, or undefined', () => {
    expect(selectAsset(doc({}), 'tool', 'linux-x64')?.bin).toBe('tool');
    expect(selectAsset(doc({}), 'tool', 'win32-x64')).toBeUndefined();
    expect(selectAsset(doc({}), 'other', 'linux-x64')).toBeUndefined();
  });
});

describe('sha256Hex', () => {
  it('hashes bytes as lowercase hex', () => {
    expect(sha256Hex(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('toolVersion', () => {
  it('gives the pinned version, so the doctor and CI read one source', () => {
    expect(toolVersion('gitleaks')).toBe('8.30.1');
  });
});

describe('extractTarGz (B02a review: the tar call must not break on Windows paths)', () => {
  // B01b (#100): this test's job is to run the real tar, so it keeps its one tar process and gets its own
  // limit; the archive is now built in the test (tarGzOf), not by a second tar. Alone the test takes well
  // under a second; on the Windows PC under load, starting Git for Windows' tar took up to 9.4 s.
  it('extracts one member from a .tar.gz, with relative paths only', () => {
    const out = mkdtempSync(join(tmpdir(), 'tar-out-'));
    extractTarGz(tarGzOf('tool', 'binary'), 'tool', out);
    expect(readFileSync(join(out, 'tool'), 'utf8')).toBe('binary');
  }, 60_000);
});

// Review round 2 (B02a setup-tools): extractTarGz's temporary folder is removed in every case. The tar step
// is given here, so no process starts.
describe('extractTarGz, its temporary folder (B02a setup-tools, review round 2)', () => {
  it('removes it after the member is copied, and when tar fails', () => {
    const out = mkdtempSync(join(tmpdir(), 'untar-'));
    const used: string[] = [];
    const untar = (work: string, member: string): void => {
      used.push(work);
      expect(existsSync(join(work, 'asset.tar.gz'))).toBe(true);
      writeFileSync(join(work, member), 'binary');
    };
    extractTarGz(Buffer.from('archive'), 'tool', out, untar);
    expect(readFileSync(join(out, 'tool'), 'utf8')).toBe('binary');
    expect(() => {
      extractTarGz(Buffer.from('archive'), 'tool', out, (work) => {
        used.push(work);
        throw new Error('tar failed');
      });
    }).toThrow('tar failed');
    expect(used).toHaveLength(2);
    expect(used.map((work) => existsSync(work))).toEqual([false, false]);
  });
});

describe('checkVersions, stricter (Claude review tools-7, B02a)', () => {
  const url = (path: string): string => `https://github.com/owner/tool/releases/download/${path}`;

  it('needs the exact version as a path segment of the url', () => {
    expect(checkVersions(doc({ url: url('v1.2.3-rc.1/tool.tar.gz') }))).toEqual([
      'tool linux-x64: url does not contain the version 1.2.3',
    ]);
    expect(checkVersions(doc({ url: url('v1.2.30/tool.tar.gz') }))).toHaveLength(1);
    expect(checkVersions(doc({ url: url('1.2.3/tool.tar.gz') }))).toEqual([]);
  });

  it("needs the url to be a release of the entry's own source, with no '..'", () => {
    expect(
      checkVersions(
        doc({ url: 'https://github.com/other/tool/releases/download/v1.2.3/t.tar.gz' }),
      ),
    ).toEqual(['tool linux-x64: url is not a release of https://github.com/owner/tool']);
    expect(checkVersions(doc({ url: url('v1.2.3/../../../evil/v1.2.3/t') }))).toHaveLength(1);
  });

  it('needs a licence and a source, and reports a malformed entry instead of throwing', () => {
    expect(checkVersions({ version: 1, binaries: { tool: null } })).toEqual([
      'tool: must be a mapping',
    ]);
    const bare = { version: 1, binaries: { tool: { version: '1.2.3', assets: {} } } };
    expect(checkVersions(bare)).toEqual([
      'tool: licence is missing',
      'tool: source must be an https GitHub repository',
      'tool: no assets',
    ]);
  });

  it('refuses a binary name that tar would read as an option', () => {
    expect(checkVersions(doc({ bin: '-P' }))).toEqual([
      'tool linux-x64: bin must be a plain file name',
    ]);
  });
});

describe('container images in versions.json (design 09 §5.11: images by digest)', () => {
  it('pins the Semgrep image by digest, and osv-scanner for the Linux runner', () => {
    expect(imageRef(real, 'semgrep')).toMatch(/^docker\.io\/semgrep\/semgrep@sha256:[0-9a-f]{64}$/);
    expect(selectAsset(real, 'osv-scanner', 'linux-x64')?.archive).toBe('none');
  });

  // B02a local-ci: the local Semgrep run refuses an image that does not answer with the pinned version.
  it("reads the Semgrep image's pinned version", () => {
    expect(imageVersion(real, 'semgrep')).toMatch(/^\d+\.\d+\.\d+$/);
  });

  it('refuses an image without a sha256 digest, a version or a licence', () => {
    const images = (entry: Record<string, unknown>): unknown => ({
      version: 1,
      binaries: {},
      images: {
        tool: {
          image: 'docker.io/owner/tool',
          version: '1.2.3',
          digest: `sha256:${'a'.repeat(64)}`,
          licence: 'MIT',
          source: 'https://github.com/owner/tool',
          ...entry,
        },
      },
    });
    expect(checkVersions(images({}))).toEqual([]);
    expect(checkVersions(images({ digest: 'latest' }))).toEqual([
      'image tool: digest must be sha256:<64 hex characters>',
    ]);
    expect(checkVersions(images({ licence: '' }))).toEqual(['image tool: licence is missing']);
  });
});

describe('install (design 09 §5.11: a download is refused unless its SHA-256 matches the pin)', () => {
  const bytes = new TextEncoder().encode('#!/bin/sh\necho tool\n');
  const pinned = (sha256: string): unknown => ({
    version: 1,
    binaries: {
      tool: {
        version: '1.2.3',
        assets: {
          [`${process.platform}-${process.arch}`]: {
            url: 'https://github.com/owner/tool/releases/download/v1.2.3/tool',
            sha256,
            archive: 'none',
            bin: 'tool',
          },
        },
      },
    },
  });
  const serve = (status = 200): void => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(bytes, { status })));
  };
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('writes the binary when the SHA-256 matches', async () => {
    serve();
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    const target = await install(pinned(sha256Hex(bytes)), 'tool', dir);
    expect(target).toBe(join(dir, 'tool'));
    expect(readFileSync(target, 'utf8')).toBe('#!/bin/sh\necho tool\n');
  });

  it('refuses a different SHA-256 and writes nothing', async () => {
    serve();
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    await expect(install(pinned('b'.repeat(64)), 'tool', dir)).rejects.toThrow(
      'tool: SHA-256 mismatch',
    );
    expect(existsSync(join(dir, 'tool'))).toBe(false);
  });

  it('refuses a failed download and a tool with no asset for this platform', async () => {
    serve(404);
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    await expect(install(pinned(sha256Hex(bytes)), 'tool', dir)).rejects.toThrow(
      'tool: download failed, HTTP 404',
    );
    await expect(install(pinned(sha256Hex(bytes)), 'other', dir)).rejects.toThrow(
      'versions.json pins no other for',
    );
  });
});

describe('checkVersions and the lookups, malformed input (B02c coverage)', () => {
  it('reports an entry, an asset or an image that is not a mapping, and an unknown platform', () => {
    expect(checkVersions({ version: 1, binaries: { tool: 'x' } })).toEqual([
      'tool: must be a mapping',
    ]);
    const entry = {
      version: '1.2.3',
      licence: 'MIT',
      source: 'https://github.com/owner/tool',
      assets: { 'linux-x64': 'x' },
    };
    expect(checkVersions({ version: 1, binaries: { tool: entry } })).toEqual([
      'tool linux-x64: must be a mapping',
    ]);
    expect(
      checkVersions({
        version: 1,
        binaries: { tool: { ...entry, assets: {} } },
        images: { a: 'x' },
      }),
    ).toEqual(['tool: no assets', 'image a: must be a mapping']);
    const assets = (doc({}) as { binaries: { tool: { assets: Record<string, unknown> } } }).binaries
      .tool.assets;
    expect(
      checkVersions({
        version: 1,
        binaries: { tool: { ...entry, assets: { 'plan9-mips': assets['linux-x64'] } } },
      }),
    ).toEqual(['tool plan9-mips: unknown platform']);
  });

  it('throws for an image or a tool that is not pinned', () => {
    expect(() => imageRef({}, 'semgrep')).toThrow('versions.json pins no image semgrep');
    expect(() => imageVersion({}, 'semgrep')).toThrow('versions.json pins no image semgrep');
    expect(() => toolVersion('no-such-tool')).toThrow('versions.json has no tool no-such-tool');
  });
});

describe('checkVersions, values of the wrong type (B02c coverage)', () => {
  it('reports a version or a source that is not a string, and a malformed image path or source', () => {
    const asset = {
      url: 'https://github.com/owner/tool/releases/download/v1.2.3/tool',
      sha256: sha,
      archive: 'none',
      bin: 'tool',
    };
    expect(
      checkVersions({
        version: 1,
        binaries: {
          tool: { version: 1, licence: 'MIT', source: 2, assets: { 'linux-x64': asset } },
        },
      }),
    ).toEqual(['tool: version must be x.y.z', 'tool: source must be an https GitHub repository']);
    const image = {
      image: 'semgrep',
      version: '1.0.0',
      digest: `sha256:${sha}`,
      licence: 'L',
      source: 'http://x',
    };
    expect(checkVersions({ version: 1, binaries: {}, images: { s: image } })).toEqual([
      'image s: image must be a registry path such as docker.io/owner/name',
      'image s: source must be an https GitHub repository',
    ]);
  });

  // B01b (#100): install() hands the archive to its tar extractor, which the test above runs for real;
  // here a fake one takes its place, so this test starts no process.
  it('installs the binary from a pinned .tar.gz', async () => {
    const archive = tarGzOf('tool', 'binary');
    const extracted: { archive: Uint8Array; member: string; dir: string }[] = [];
    const extractTar = (bytes: Uint8Array, member: string, dir: string): void => {
      extracted.push({ archive: bytes, member, dir });
      writeFileSync(join(dir, member), 'binary');
    };
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(archive)));
    const pinned = {
      version: 1,
      binaries: {
        tool: {
          version: '1.2.3',
          assets: {
            [`${process.platform}-${process.arch}`]: {
              url: 'https://github.com/owner/tool/releases/download/v1.2.3/tool.tar.gz',
              sha256: sha256Hex(archive),
              archive: 'tar.gz',
              bin: 'tool',
            },
          },
        },
      },
    };
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    try {
      expect(readFileSync(await install(pinned, 'tool', out, extractTar), 'utf8')).toBe('binary');
      expect(extracted).toEqual([{ archive, member: 'tool', dir: out }]);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  // B01b review round 1: CI's fetch-tool step calls install() with no extractor, so a .tar.gz must go to
  // the real extractTarGz. This test's job is that one real tar process, so it has its own limit, like the
  // extractTarGz test (up to 9.4 s on the Windows PC under load).
  it('installs a pinned .tar.gz with the real extractTarGz when it is given no extractor', async () => {
    const archive = tarGzOf('tool', 'binary');
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(archive)));
    const pinned = {
      version: 1,
      binaries: {
        tool: {
          version: '1.2.3',
          assets: {
            [`${process.platform}-${process.arch}`]: {
              url: 'https://github.com/owner/tool/releases/download/v1.2.3/tool.tar.gz',
              sha256: sha256Hex(archive),
              archive: 'tar.gz',
              bin: 'tool',
            },
          },
        },
      },
    };
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    try {
      expect(readFileSync(await install(pinned, 'tool', out), 'utf8')).toBe('binary');
    } finally {
      vi.unstubAllGlobals();
    }
  }, 60_000);
});

/**
 * A .tar.gz with one regular file, as a release asset would be (B01b, #100: built here, so no tar process
 * makes the fixture). One POSIX ustar header block, the data padded to 512 bytes, two zero blocks, gzip.
 */
function tarGzOf(name: string, data: string): Uint8Array<ArrayBuffer> {
  const body = Buffer.from(data);
  const header = Buffer.alloc(512);
  const field = (text: string, at: number): void => {
    header.write(text, at, 'ascii');
  };
  field(name, 0);
  field('0000644\0', 100);
  field('0000000\0', 108);
  field('0000000\0', 116);
  field(`${body.length.toString(8).padStart(11, '0')}\0`, 124);
  field('00000000000\0', 136);
  field('        ', 148);
  field('0', 156);
  field('ustar\0', 257);
  field('00', 263);
  let sum = 0;
  for (const byte of header) sum += byte;
  field(`${sum.toString(8).padStart(6, '0')}\0 `, 148);
  const padding = Buffer.alloc((512 - (body.length % 512)) % 512);
  return new Uint8Array(gzipSync(Buffer.concat([header, body, padding, Buffer.alloc(1024)])));
}

/** A zip with one entry per member (stored or deflated), as a release asset would be (B13b). */
function zipOf(members: { name: string; data: Buffer; deflate: boolean; crc?: number }[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const member of members) {
    const name = Buffer.from(member.name);
    const body = member.deflate ? deflateRawSync(member.data) : member.data;
    const crc = member.crc ?? crc32(member.data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(member.deflate ? 8 : 0, 8);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(member.data.length, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(member.deflate ? 8 : 0, 10);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(body.length, 20);
    central.writeUInt32LE(member.data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, body);
    centrals.push(central, name);
    offset += local.length + name.length + body.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(members.length, 8);
  end.writeUInt16LE(members.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

describe('extractZip (B13b: Deno ships zips; Git for Windows has no unzip)', () => {
  const binary = Buffer.from('#!deno binary '.repeat(50));

  it('extracts the named member, deflated or stored, and nothing else', () => {
    for (const deflate of [true, false]) {
      const out = mkdtempSync(join(tmpdir(), 'zip-'));
      const zip = zipOf([
        { name: 'README.md', data: Buffer.from('other'), deflate },
        { name: 'deno', data: binary, deflate },
      ]);
      extractZip(zip, 'deno', out);
      expect(readFileSync(join(out, 'deno'))).toEqual(binary);
      expect(existsSync(join(out, 'README.md'))).toBe(false);
    }
  });

  it('refuses a member whose CRC-32 does not match, a missing member and a file that is no zip', () => {
    const out = mkdtempSync(join(tmpdir(), 'zip-'));
    const bad = zipOf([{ name: 'deno', data: binary, deflate: true, crc: 1 }]);
    expect(() => {
      extractZip(bad, 'deno', out);
    }).toThrow(/CRC/);
    expect(existsSync(join(out, 'deno'))).toBe(false);
    expect(() => {
      extractZip(zipOf([{ name: 'deno', data: binary, deflate: true }]), 'deno.exe', out);
    }).toThrow(/no member deno\.exe/);
    expect(() => {
      extractZip(Buffer.from('not a zip at all, just some bytes'), 'deno', out);
    }).toThrow(/end of central directory/);
  });

  it('installs a pinned zip asset when its SHA-256 matches', async () => {
    const zip = zipOf([{ name: 'deno', data: binary, deflate: true }]);
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(new Uint8Array(zip))));
    const pinned = {
      version: 1,
      binaries: {
        deno: {
          version: '2.1.4',
          assets: {
            [`${process.platform}-${process.arch}`]: {
              url: 'https://github.com/denoland/deno/releases/download/v2.1.4/deno.zip',
              sha256: sha256Hex(zip),
              archive: 'zip',
              bin: 'deno',
            },
          },
        },
      },
    };
    try {
      const out = mkdtempSync(join(tmpdir(), 'install-'));
      expect(readFileSync(await install(pinned, 'deno', out))).toEqual(binary);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('pins Deno 2.1.4 with the official SHA-256 of each zip (checked against denoland/deno’s .sha256sum files)', () => {
    expect(selectAsset(real, 'deno', 'linux-x64')?.sha256).toBe(
      '54a81939cccb2af114c4d0a68a554cf4a04b1f08728e70f663f83781de19d785',
    );
    expect(selectAsset(real, 'deno', 'win32-x64')?.sha256).toBe(
      'd85abec3fc5533c20f1369b9c2fbb5f49348d1f69994779c09f56383bd46aa10',
    );
    expect(selectAsset(real, 'deno', 'win32-x64')?.bin).toBe('deno.exe');
  });
});

// Round 2 review (B02a local-ci): one function names the tools folder, so osv.ts looks where fetch-tool wrote.
describe('toolsBinDir (B02a local-ci, round 2)', () => {
  it('is node_modules/.cache/tools/bin on the PC, and RUNNER_TEMP/cousj-tools in CI', () => {
    expect(toolsBinDir(undefined)).toMatch(/node_modules[\\/]\.cache[\\/]tools[\\/]bin$/);
    expect(toolsBinDir(join('runner', 'temp'))).toBe(join('runner', 'temp', 'cousj-tools'));
  });
});

// B02a setup-tools (audit of 26 Nov 2026, T5): on a PC the pinned tools live once per user, with the tool's
// version in the path, so every build folder (git worktree) shares them and two pins never fight.
describe('sharedToolDir (B02a setup-tools, T5)', () => {
  it('is <home>/.cache/cousj-tools/<name>/<version>, the same from every build folder', () => {
    expect(sharedToolDir('deno', '2.1.4', {}, join('home', 'me'))).toBe(
      join('home', 'me', '.cache', 'cousj-tools', 'deno', '2.1.4'),
    );
    expect(sharedToolDir('deno', '2.1.4', {})).toMatch(
      /\.cache[\\/]cousj-tools[\\/]deno[\\/]2\.1\.4$/,
    );
    expect(sharedToolDir('deno', '2.1.4', {})).not.toMatch(/node_modules/);
  });

  it('follows COUSJ_TOOLS_DIR when it is set, and ignores an empty one', () => {
    const env = { COUSJ_TOOLS_DIR: resolve('d', 'tools') };
    expect(sharedToolDir('osv-scanner', '2.6.0', env, 'home')).toBe(
      resolve('d', 'tools', 'osv-scanner', '2.6.0'),
    );
    expect(sharedToolDir('osv-scanner', '2.6.0', { COUSJ_TOOLS_DIR: '' }, 'home')).toBe(
      join('home', '.cache', 'cousj-tools', 'osv-scanner', '2.6.0'),
    );
  });
});

// Review round 2: the gates start the tool from the repository root, so a relative folder would let the pin
// check read one file and the run start another. A relative override is refused; its value is not printed.
describe('sharedToolDir, a relative COUSJ_TOOLS_DIR (B02a setup-tools, review round 2)', () => {
  it('refuses an override that is not an absolute path, naming the variable and not its value', () => {
    for (const relative of [join('my', 'tools'), '.', join('..', 'elsewhere')]) {
      let message = '';
      try {
        sharedToolDir('deno', '2.1.4', { COUSJ_TOOLS_DIR: relative }, 'home');
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toBe('COUSJ_TOOLS_DIR must be an absolute path');
    }
  });

  // Check of round 2: on Windows a rooted path with no drive ("/tools") passes isAbsolute but still depends on
  // the current drive. It is resolved once, when it is read, so the hash and the run see one full path. The
  // test runs on the real platform: node's win32 resolve needs a Windows current folder to give a drive.
  it('pins a rooted override with no drive to one full path, drive included on Windows', () => {
    const dir = sharedToolDir('deno', '2.1.4', { COUSJ_TOOLS_DIR: '/tools' }, 'home');
    expect(dir).toBe(join(resolve('/tools'), 'deno', '2.1.4'));
    expect(dir).toMatch(process.platform === 'win32' ? /^[A-Za-z]:\\tools\\/ : /^\/tools\//);
  });
});

// Check of round 2: a clean-up that fails (a locked file on Windows) never replaces the real result.
describe('a failed clean-up of a temporary folder (B02a setup-tools, check of round 2)', () => {
  const locked = (): void => {
    vi.mocked(rmSync).mockImplementationOnce(() => {
      throw new Error('EBUSY: resource busy or locked');
    });
  };
  const untar = (work: string, member: string): void => {
    writeFileSync(join(work, member), 'binary');
  };
  const local = join('tools', 'deno', '2.1.4', 'deno.exe');
  const tar = Buffer.from('a stand-in for the archive');
  const asset: Asset = {
    url: 'https://github.com/denoland/deno/releases/download/v2.1.4/deno.tar.gz',
    sha256: sha256Hex(tar),
    archive: 'tar.gz',
    bin: 'deno.exe',
  };
  const read = (path: string): Uint8Array => (path === local ? Buffer.from('binary') : tar);
  const extractTar = (_bytes: Uint8Array, member: string, dir: string): void => {
    writeFileSync(join(dir, member), 'binary');
  };

  afterEach(() => {
    vi.mocked(rmSync).mockClear();
  });

  it('extractTarGz still extracts, and still throws tar’s own error', () => {
    const out = mkdtempSync(join(tmpdir(), 'untar-'));
    locked();
    extractTarGz(tar, 'tool', out, untar);
    expect(readFileSync(join(out, 'tool'), 'utf8')).toBe('binary');
    locked();
    expect(() => {
      extractTarGz(tar, 'tool', out, () => {
        throw new Error('tar failed');
      });
    }).toThrow('tar failed');
    expect(vi.mocked(rmSync)).toHaveBeenCalledTimes(2);
  });

  it('pinFindings still gives its verdict, and still throws the extraction’s own error', () => {
    locked();
    expect(pinFindings('deno', local, read, asset, 'win32-x64', extractTar)).toEqual([]);
    locked();
    expect(() =>
      pinFindings('deno', local, read, asset, 'win32-x64', () => {
        throw new Error('tar failed');
      }),
    ).toThrow('tar failed');
    expect(vi.mocked(rmSync)).toHaveBeenCalledTimes(2);
  });
});

// T12: versions.json pins the SHA-256 of the downloaded asset. For a plain binary that is the file itself; for
// an archive (Deno's zip) the verified archive is kept beside the binary, and the binary must be its member.
describe('pinFindings (B02a setup-tools, T12: a local pinned binary is checked before it runs)', () => {
  const binary = Buffer.from('#!deno binary '.repeat(50));
  const zip = zipOf([{ name: 'deno.exe', data: binary, deflate: true }]);
  const local = join('tools', 'deno', '2.1.4', 'deno.exe');
  const hint = 'refused (reinstall it: node tools/ci/fetch-tool.ts deno)';
  const asset = (archive: string, bytes: Uint8Array): Asset => ({
    url: 'https://github.com/denoland/deno/releases/download/v2.1.4/deno.zip',
    sha256: sha256Hex(bytes),
    archive,
    bin: 'deno.exe',
  });
  const files =
    (map: Record<string, Uint8Array>) =>
    (path: string): Uint8Array => {
      const bytes = map[path];
      if (bytes === undefined) throw new Error(`ENOENT ${path}`);
      return bytes;
    };

  it('names the archive kept beside a binary', () => {
    expect(archiveCopy(local)).toBe(`${local}.archive`);
  });

  it('does not read a binary found only on the PATH, and refuses a platform with no pin', () => {
    expect(pinFindings('deno', 'deno', files({}), asset('zip', zip), 'win32-x64')).toEqual([]);
    expect(pinFindings('deno', local, files({}), undefined, 'darwin-arm64')).toEqual([
      'tools/ci/versions.json pins no deno for darwin-arm64, so its SHA-256 cannot be checked',
    ]);
  });

  it('checks a plain binary against the pin itself', () => {
    const read = files({ [local]: binary });
    expect(pinFindings('deno', local, read, asset('none', binary), 'win32-x64')).toEqual([]);
    const pin = asset('none', Buffer.from('another file'));
    expect(pinFindings('deno', local, read, pin, 'win32-x64')).toEqual([
      `${local} has the SHA-256 ${sha256Hex(binary)}, but tools/ci/versions.json pins ${pin.sha256} for win32-x64: ${hint}`,
    ]);
  });

  it('passes a zip’s binary when the kept archive is the pin and the binary is its member', () => {
    const read = files({ [local]: binary, [archiveCopy(local)]: zip });
    expect(pinFindings('deno', local, read, asset('zip', zip), 'win32-x64')).toEqual([]);
  });

  it('refuses a zip’s binary with no archive beside it, even one that answers the pinned version', () => {
    expect(
      pinFindings('deno', local, files({ [local]: binary }), asset('zip', zip), 'win32-x64'),
    ).toEqual([
      `${local} has no verified archive beside it (${archiveCopy(local)}), so its SHA-256 cannot be checked: ${hint}`,
    ]);
  });

  it('refuses an archive whose SHA-256 is not the pin', () => {
    const other = zipOf([{ name: 'deno.exe', data: Buffer.from('swapped'), deflate: true }]);
    const read = files({ [local]: Buffer.from('swapped'), [archiveCopy(local)]: other });
    expect(pinFindings('deno', local, read, asset('zip', zip), 'win32-x64')).toEqual([
      `${archiveCopy(local)} has the SHA-256 ${sha256Hex(other)}, but tools/ci/versions.json pins ${sha256Hex(zip)} for win32-x64: ${hint}`,
    ]);
  });

  it('refuses a binary that is not the member of its pinned archive', () => {
    const read = files({ [local]: Buffer.from('swapped'), [archiveCopy(local)]: zip });
    expect(pinFindings('deno', local, read, asset('zip', zip), 'win32-x64')).toEqual([
      `${local} is not the deno.exe of its pinned archive: ${hint}`,
    ]);
  });

  it('checks a .tar.gz the same way, through the extractor it is given', () => {
    const tar = tarGzOf('deno.exe', 'binary');
    const read = files({ [local]: Buffer.from('binary'), [archiveCopy(local)]: tar });
    const extractTar = (_bytes: Uint8Array, member: string, dir: string): void => {
      writeFileSync(join(dir, member), 'binary');
    };
    expect(pinFindings('deno', local, read, asset('tar.gz', tar), 'win32-x64', extractTar)).toEqual(
      [],
    );
    const swapped = files({ [local]: Buffer.from('other'), [archiveCopy(local)]: tar });
    expect(
      pinFindings('deno', local, swapped, asset('tar.gz', tar), 'win32-x64', extractTar),
    ).toEqual([`${local} is not the deno.exe of its pinned archive: ${hint}`]);
  });

  // Review round 2: the check of a .tar.gz tool unpacks into a temporary folder, removed in every case.
  it('removes the temporary folder of a .tar.gz check, on success and when the extraction throws', () => {
    const tar = tarGzOf('deno.exe', 'binary');
    const read = files({ [local]: Buffer.from('binary'), [archiveCopy(local)]: tar });
    const used: string[] = [];
    const extractTar = (_bytes: Uint8Array, member: string, dir: string): void => {
      used.push(dir);
      writeFileSync(join(dir, member), 'binary');
    };
    expect(pinFindings('deno', local, read, asset('tar.gz', tar), 'win32-x64', extractTar)).toEqual(
      [],
    );
    const failing = (_bytes: Uint8Array, member: string, dir: string): void => {
      extractTar(_bytes, member, dir);
      throw new Error('tar failed');
    };
    expect(() =>
      pinFindings('deno', local, read, asset('tar.gz', tar), 'win32-x64', failing),
    ).toThrow('tar failed');
    expect(used).toHaveLength(2);
    expect(used.map((dir) => existsSync(dir))).toEqual([false, false]);
  });

  // Review round 1: fetch-tool's own command installs into the build folder only, so it cannot repair the
  // shared install, which the lookups take first. The hint names the command that writes where the file is.
  it('names pnpm setup:tools for a refused binary of the shared folder, fetch-tool for the build folder’s', () => {
    const shared = join('tools', 'deno', '2.1.4');
    const fix = 'refused (reinstall it: pnpm setup:tools)';
    const pin = asset('none', Buffer.from('another file'));
    const plain = files({ [local]: binary });
    expect(
      pinFindings('deno', local, plain, pin, 'win32-x64', undefined, shared)[0]?.endsWith(fix),
    ).toBe(true);
    const zipPin = asset('zip', zip);
    expect(pinFindings('deno', local, plain, zipPin, 'win32-x64', undefined, shared)).toEqual([
      `${local} has no verified archive beside it (${archiveCopy(local)}), so its SHA-256 cannot be checked: ${fix}`,
    ]);
    const swapped = files({ [local]: Buffer.from('swapped'), [archiveCopy(local)]: zip });
    expect(pinFindings('deno', local, swapped, zipPin, 'win32-x64', undefined, shared)).toEqual([
      `${local} is not the deno.exe of its pinned archive: ${fix}`,
    ]);
    // A binary of this build folder, though a shared folder exists: fetch-tool's command repairs it.
    const folder = join('repo', 'node_modules', '.cache', 'tools', 'bin', 'deno.exe');
    expect(
      pinFindings(
        'deno',
        folder,
        files({ [folder]: binary }),
        pin,
        'win32-x64',
        undefined,
        shared,
      )[0],
    ).toContain(hint);
  });
});

describe('install, keeping the verified archive (B02a setup-tools, T12)', () => {
  const binary = Buffer.from('#!deno binary '.repeat(50));
  const zip = zipOf([{ name: 'deno', data: binary, deflate: true }]);
  const platform = `${process.platform}-${process.arch}`;
  const pinned = (archive: string, bytes: Uint8Array): unknown => ({
    version: 1,
    binaries: {
      deno: {
        version: '2.1.4',
        assets: {
          [platform]: {
            url: 'https://github.com/denoland/deno/releases/download/v2.1.4/deno.zip',
            sha256: sha256Hex(bytes),
            archive,
            bin: 'deno',
          },
        },
      },
    },
  });
  const serve = (bytes: Uint8Array): void => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response(new Uint8Array(bytes))));
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps the archive beside the binary when asked, so pinFindings can check the install', async () => {
    serve(zip);
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    const versions = pinned('zip', zip);
    const target = await install(versions, 'deno', out, undefined, true);
    expect(readFileSync(archiveCopy(target))).toEqual(zip);
    expect(
      pinFindings('deno', target, readFileSync, selectAsset(versions, 'deno', platform), platform),
    ).toEqual([]);
  });

  it('keeps none by default (CI), nor for a plain binary', async () => {
    serve(zip);
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    expect(existsSync(archiveCopy(await install(pinned('zip', zip), 'deno', out)))).toBe(false);
    serve(binary);
    const plain = await install(pinned('none', binary), 'deno', out, undefined, true);
    expect(existsSync(archiveCopy(plain))).toBe(false);
  });

  it('writes no archive when the SHA-256 differs', async () => {
    serve(zip);
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    await expect(
      install(pinned('zip', Buffer.from('x')), 'deno', out, undefined, true),
    ).rejects.toThrow('deno: SHA-256 mismatch');
    expect(existsSync(join(out, 'deno.archive'))).toBe(false);
    expect(existsSync(join(out, 'deno'))).toBe(false);
  });

  // Review round 1: an install that stops half-way must never leave a binary with no verified archive beside
  // it (the gates would refuse it for ever, or worse, a later change could run it). The archive is written
  // first and the binary last.
  it('writes the archive before the binary: a failed extraction leaves no binary', async () => {
    const tar = tarGzOf('deno', 'binary');
    serve(tar);
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    const seen: boolean[] = [];
    const failing = (): void => {
      seen.push(existsSync(join(out, 'deno.archive')), existsSync(join(out, 'deno')));
      throw new Error('interrupted');
    };
    await expect(install(pinned('tar.gz', tar), 'deno', out, failing, true)).rejects.toThrow(
      'interrupted',
    );
    expect(seen).toEqual([true, false]);
    expect(existsSync(join(out, 'deno'))).toBe(false);
    expect(readFileSync(join(out, 'deno.archive'))).toEqual(Buffer.from(tar));
  });

  // Review round 2: a binary is written with its mode in one step, so an install killed right after the write
  // never leaves a file that is called present and cannot run. The archive still comes first.
  it('writes a zip’s binary and a plain binary already executable (mode 0o755), the archive first', async () => {
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    const written: [path: string, mode: number | undefined][] = [];
    const write = (path: string, bytes: Uint8Array, options?: { mode: number }): void => {
      written.push([path, options?.mode]);
      writeFileSync(path, bytes, options);
    };
    serve(zip);
    await install(pinned('zip', zip), 'deno', out, undefined, true, write);
    serve(binary);
    await install(pinned('none', binary), 'deno', out, undefined, true, write);
    expect(written).toEqual([
      [join(out, 'deno.archive'), undefined],
      [join(out, 'deno'), 0o755],
      [join(out, 'deno'), 0o755],
    ]);
    expect(readFileSync(join(out, 'deno'))).toEqual(binary);
  });

  it('does the same for a zip whose extraction fails', async () => {
    const other = zipOf([{ name: 'not-deno', data: binary, deflate: true }]);
    serve(other);
    const out = mkdtempSync(join(tmpdir(), 'install-'));
    await expect(install(pinned('zip', other), 'deno', out, undefined, true)).rejects.toThrow(
      'zip: no member deno',
    );
    expect(existsSync(join(out, 'deno'))).toBe(false);
    expect(existsSync(join(out, 'deno.archive'))).toBe(true);
  });
});

// CI outages (Wed 16 Dec 2026): a 5xx or a 429 from the release host, or a reset connection, failed the whole job.
// A planted failure: a real local HTTP server answers the first tries with an error, then with the asset.
describe('install, a download that fails for a moment (CI outages, Wed 16 Dec 2026)', () => {
  const bytes = new TextEncoder().encode('#!/bin/sh\necho tool\n');
  type Answer = number | 'reset';
  let server: Server | undefined;
  afterEach(async () => {
    await new Promise<void>((done) => {
      if (server === undefined) done();
      else
        server.close(() => {
          done();
        });
    });
    server = undefined;
  });

  /** Serves `answers` in order, then the asset; returns the asset's url and the requests it saw. */
  const serve = async (answers: Answer[]): Promise<{ url: string; requests: () => number }> => {
    let seen = 0;
    server = createServer((request, response) => {
      const answer = answers[seen];
      seen += 1;
      if (answer === 'reset') {
        request.socket.destroy();
        return;
      }
      response.writeHead(answer ?? 200);
      response.end(answer === undefined ? bytes : 'outage');
    });
    await new Promise<void>((done) => server?.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    return { url: `http://127.0.0.1:${String(port)}/tool`, requests: () => seen };
  };
  const pinned = (url: string, sha256 = sha256Hex(bytes)): unknown => ({
    version: 1,
    binaries: {
      tool: {
        version: '1.2.3',
        assets: {
          [`${process.platform}-${process.arch}`]: { url, sha256, archive: 'none', bin: 'tool' },
        },
      },
    },
  });
  const noWait = (waits: number[]) => ({
    delaysMs: RETRY_DELAYS_MS,
    sleep: (ms: number) => {
      waits.push(ms);
      return Promise.resolve();
    },
    log: () => undefined,
  });

  it('retries a 503, a 429 and a reset connection, then installs the verified asset', async () => {
    const { url, requests } = await serve([503, 429, 'reset']);
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    const waits: number[] = [];
    const target = await install(
      pinned(url),
      'tool',
      dir,
      extractTarGz,
      false,
      writeFileSync,
      noWait(waits),
    );
    expect(readFileSync(target, 'utf8')).toBe('#!/bin/sh\necho tool\n');
    expect(requests()).toBe(4);
    expect(waits).toEqual([...RETRY_DELAYS_MS]);
  });

  it('waits longer each time and retries 3 times at most', () => {
    expect(RETRY_DELAYS_MS).toHaveLength(3);
    expect(RETRY_DELAYS_MS[0]).toBeGreaterThan(0);
    expect(RETRY_DELAYS_MS[1]).toBeGreaterThan(RETRY_DELAYS_MS[0] ?? 0);
    expect(RETRY_DELAYS_MS[2]).toBeGreaterThan(RETRY_DELAYS_MS[1] ?? 0);
  });

  it('gives up after 4 tries with the last status, and writes nothing', async () => {
    const { url, requests } = await serve([503, 500, 429, 504, 503]);
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    const waits: number[] = [];
    await expect(
      install(pinned(url), 'tool', dir, extractTarGz, false, writeFileSync, noWait(waits)),
    ).rejects.toThrow('tool: download failed, HTTP 504 (4 tries)');
    expect(requests()).toBe(4);
    expect(existsSync(join(dir, 'tool'))).toBe(false);
  });

  it('never retries a 404 or another 4xx: the pin names a file that is not there', async () => {
    const { url, requests } = await serve([404]);
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    const waits: number[] = [];
    await expect(
      install(pinned(url), 'tool', dir, extractTarGz, false, writeFileSync, noWait(waits)),
    ).rejects.toThrow('tool: download failed, HTTP 404');
    expect(requests()).toBe(1);
    expect(waits).toEqual([]);
  });

  it('keeps the SHA-256 check after a retry, and never retries a mismatch', async () => {
    const { url, requests } = await serve([503]);
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    const waits: number[] = [];
    await expect(
      install(
        pinned(url, 'b'.repeat(64)),
        'tool',
        dir,
        extractTarGz,
        false,
        writeFileSync,
        noWait(waits),
      ),
    ).rejects.toThrow('tool: SHA-256 mismatch');
    expect(requests()).toBe(2);
    expect(existsSync(join(dir, 'tool'))).toBe(false);
  });

  it('says each retry in one fixed line, the status and the wait, never the body', async () => {
    const { url } = await serve([503]);
    const dir = mkdtempSync(join(tmpdir(), 'install-'));
    const lines: string[] = [];
    const retry = {
      ...noWait([]),
      log: (line: string) => {
        lines.push(line);
      },
    };
    await install(pinned(url), 'tool', dir, extractTarGz, false, writeFileSync, retry);
    expect(lines).toEqual([`fetch-tool: tool: download failed (HTTP 503), retry 1 of 3 in 5 s`]);
  });
});
