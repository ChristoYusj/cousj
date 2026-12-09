// pnpm setup:tools (B02a setup-tools; audit of 26 Nov 2026, T5 and T6): every pinned tool this platform has
// an asset for, installed once per user through fetch-tool's install() and checked against its pin. No test
// here downloads or starts anything: the files, the folder maker and the installer are given.
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadVersions, sha256Hex, sharedToolDir } from './fetch-tool.ts';
import { type Deps, formatLine, setupTools, toolChecks } from './setup-tools.ts';

const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);
const env = { COUSJ_TOOLS_DIR: resolve('shared', 'tools') };
const tool = (name: string, platforms: string[], body = name): Record<string, unknown> => ({
  version: '1.2.3',
  licence: 'MIT',
  source: `https://github.com/owner/${name}`,
  assets: Object.fromEntries(
    platforms.map((platform) => [
      platform,
      {
        url: `https://github.com/owner/${name}/releases/download/v1.2.3/${name}`,
        sha256: sha256Hex(bytes(body)),
        archive: 'none',
        bin: name,
      },
    ]),
  ),
});
const doc = {
  version: 1,
  binaries: {
    alpha: tool('alpha', ['win32-x64', 'linux-x64']),
    beta: tool('beta', ['win32-x64']),
    gamma: tool('gamma', ['linux-x64']),
  },
};
const pathOf = (name: string): string => join(sharedToolDir(name, '1.2.3', env), name);

/** A machine whose files are `files`; `download` is what the installer writes for a tool, or its error. */
function machine(
  files: Record<string, string>,
  download: (name: string) => string = (name) => name,
): { deps: Deps; installed: [name: string, dir: string][]; made: string[] } {
  const disk = new Map(Object.entries(files).map(([path, text]) => [path, bytes(text)]));
  const installed: [string, string][] = [];
  const made: string[] = [];
  const deps: Deps = {
    exists: (path) => disk.has(path),
    readBinary: (path) => disk.get(path) ?? bytes(''),
    mkdir: (dir) => {
      made.push(dir);
    },
    install: (versions, name, dir) => {
      expect(versions).toBe(doc);
      installed.push([name, dir]);
      const target = join(dir, name);
      disk.set(target, bytes(download(name)));
      return Promise.resolve(target);
    },
  };
  return { deps, installed, made };
}

describe('setupTools (B02a setup-tools, T5)', () => {
  it('installs what the shared folder lacks, keeps what is there, and says so one line per tool', async () => {
    const pc = machine({ [pathOf('alpha')]: 'alpha' });
    expect(await setupTools(doc, 'win32-x64', env, pc.deps)).toEqual([
      { name: 'alpha 1.2.3', state: 'present', detail: pathOf('alpha') },
      { name: 'beta 1.2.3', state: 'installed', detail: pathOf('beta') },
      {
        name: 'gamma 1.2.3',
        state: 'skipped',
        detail: 'tools/ci/versions.json pins no gamma for win32-x64',
      },
    ]);
    expect(pc.installed).toEqual([['beta', sharedToolDir('beta', '1.2.3', env)]]);
    expect(pc.made).toEqual([sharedToolDir('beta', '1.2.3', env)]);
  });

  it('installs again a tool whose SHA-256 is no longer the pin', async () => {
    const pc = machine({ [pathOf('alpha')]: 'tampered', [pathOf('beta')]: 'beta' });
    const lines = await setupTools(doc, 'win32-x64', env, pc.deps);
    expect(lines.map((line) => line.state)).toEqual(['installed', 'present', 'skipped']);
    expect(pc.installed).toEqual([['alpha', sharedToolDir('alpha', '1.2.3', env)]]);
  });

  it('reports a failed install with its reason, and goes on to the next tool', async () => {
    const pc = machine({}, (name) => {
      if (name === 'alpha') throw new Error('alpha: SHA-256 mismatch (expected a, got b); refused');
      return name;
    });
    expect(await setupTools(doc, 'win32-x64', env, pc.deps)).toEqual([
      {
        name: 'alpha 1.2.3',
        state: 'failed',
        detail: 'alpha: SHA-256 mismatch (expected a, got b); refused',
      },
      { name: 'beta 1.2.3', state: 'installed', detail: pathOf('beta') },
      expect.objectContaining({ state: 'skipped' }),
    ]);
  });

  it('never calls a tool installed when the file it got is not the pin', async () => {
    const pc = machine({}, () => 'something else');
    const [alpha] = await setupTools(doc, 'win32-x64', env, pc.deps);
    expect(alpha?.state).toBe('failed');
    expect(alpha?.detail).toContain(`${pathOf('alpha')} has the SHA-256`);
    expect(alpha?.detail).toContain('refused (reinstall it: pnpm setup:tools)');
  });

  // Review round 2: a relative COUSJ_TOOLS_DIR is refused before anything is installed.
  it('installs nothing when COUSJ_TOOLS_DIR is not an absolute path', async () => {
    const pc = machine({});
    const relative = { COUSJ_TOOLS_DIR: join('my', 'tools') };
    await expect(setupTools(doc, 'win32-x64', relative, pc.deps)).rejects.toThrow(
      'COUSJ_TOOLS_DIR must be an absolute path',
    );
    expect(pc.installed).toEqual([]);
    expect(pc.made).toEqual([]);
  });

  // Review round 2 (cloud lane, Tue 8 Dec 2026): a file of the shared folder that cannot be read (EACCES, a
  // locked file) is that tool's failure, not the end of the run.
  it('reports a tool whose file cannot be read as failed, and goes on to the next tool', async () => {
    const pc = machine({ [pathOf('alpha')]: 'alpha' });
    const readBinary = pc.deps.readBinary;
    pc.deps.readBinary = (path) => {
      if (path === pathOf('alpha')) throw new Error(`EACCES: permission denied, open '${path}'`);
      return readBinary(path);
    };
    expect(await setupTools(doc, 'win32-x64', env, pc.deps)).toEqual([
      {
        name: 'alpha 1.2.3',
        state: 'failed',
        detail: `EACCES: permission denied, open '${pathOf('alpha')}'`,
      },
      { name: 'beta 1.2.3', state: 'installed', detail: pathOf('beta') },
      expect.objectContaining({ state: 'skipped' }),
    ]);
  });

  it('installs nothing when versions.json is malformed', async () => {
    const pc = machine({});
    const bad = {
      version: 1,
      binaries: { alpha: { ...tool('alpha', ['win32-x64']), licence: '' } },
    };
    expect(await setupTools(bad, 'win32-x64', env, pc.deps)).toEqual([
      { name: 'tools/ci/versions.json', state: 'failed', detail: 'alpha: licence is missing' },
    ]);
    expect(pc.installed).toEqual([]);
  });

  it('prints one line per tool', () => {
    expect(formatLine({ name: 'alpha 1.2.3', state: 'present', detail: 'here' })).toBe(
      'setup:tools: present    alpha 1.2.3  here',
    );
    expect(formatLine({ name: 'alpha 1.2.3', state: 'failed', detail: 'why' })).toBe(
      'setup:tools: FAILED     alpha 1.2.3  why',
    );
  });
});

describe('toolChecks, the doctor’s lines for the shared tool folder (B02a setup-tools, T6)', () => {
  it('passes a tool that is there with the pinned SHA-256, and names the fix for the others', () => {
    const pc = machine({ [pathOf('alpha')]: 'alpha' });
    expect(toolChecks(doc, 'win32-x64', env, pc.deps.exists, pc.deps.readBinary)).toEqual([
      { name: 'alpha 1.2.3 (shared)', ok: true, detail: pathOf('alpha') },
      {
        name: 'beta 1.2.3 (shared)',
        ok: false,
        detail: `not in ${sharedToolDir('beta', '1.2.3', env)} (run pnpm setup:tools)`,
      },
    ]);
    const tampered = machine({ [pathOf('alpha')]: 'tampered', [pathOf('beta')]: 'beta' });
    const [alpha, beta] = toolChecks(
      doc,
      'win32-x64',
      env,
      tampered.deps.exists,
      tampered.deps.readBinary,
    );
    expect(alpha?.ok).toBe(false);
    expect(alpha?.detail).toContain('refused (reinstall it: pnpm setup:tools)');
    expect(beta?.ok).toBe(true);
  });

  // Review rounds 1 and 2 (cloud lane, Tue 8 Dec 2026): the doctor prints every line, so a check that cannot
  // be made is a FAIL line, never a throw that hides the doctor's other checks.
  it('gives a FAIL line, not a throw, for a file it cannot read, and still checks the next tool', () => {
    const pc = machine({ [pathOf('alpha')]: 'alpha', [pathOf('beta')]: 'beta' });
    const readBinary = (path: string): Uint8Array => {
      if (path === pathOf('alpha')) throw new Error(`EACCES: permission denied, open '${path}'`);
      return pc.deps.readBinary(path);
    };
    expect(toolChecks(doc, 'win32-x64', env, pc.deps.exists, readBinary)).toEqual([
      {
        name: 'alpha 1.2.3 (shared)',
        ok: false,
        detail: `EACCES: permission denied, open '${pathOf('alpha')}'`,
      },
      { name: 'beta 1.2.3 (shared)', ok: true, detail: pathOf('beta') },
    ]);
  });

  it('gives one FAIL line, not a throw, when COUSJ_TOOLS_DIR is not an absolute path', () => {
    const pc = machine({});
    const relative = { COUSJ_TOOLS_DIR: join('my', 'tools') };
    const lines = toolChecks(doc, 'win32-x64', relative, pc.deps.exists, pc.deps.readBinary);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ name: 'shared tool folder', ok: false });
    expect(lines[0]?.detail).toContain('COUSJ_TOOLS_DIR must be an absolute path');
  });

  // Review round 1: no test reads the developer's real shared folder. Only versions.json is the real one; the
  // folder is one that does not exist, and the file functions are given.
  it('lists the tools the real versions.json pins for this platform, reading no real folder', () => {
    const asked: string[] = [];
    const nowhere = { COUSJ_TOOLS_DIR: resolve('no', 'such', 'folder') };
    const checks = toolChecks(
      loadVersions(),
      'win32-x64',
      nowhere,
      (path) => {
        asked.push(path);
        return false;
      },
      () => {
        throw new Error('no test reads a real tool');
      },
    );
    expect(checks.map((check) => check.name)).toEqual([
      expect.stringMatching(/^osv-scanner \d+\.\d+\.\d+ \(shared\)$/),
      expect.stringMatching(/^deno \d+\.\d+\.\d+ \(shared\)$/),
    ]);
    expect(checks.every((check) => !check.ok && check.detail.includes('pnpm setup:tools'))).toBe(
      true,
    );
    expect(asked.every((path) => path.startsWith(resolve('no', 'such', 'folder')))).toBe(true);
    expect(asked).toHaveLength(2);
  });
});
