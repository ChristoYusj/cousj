import { execSync } from 'node:child_process';
import type * as ChildProcess from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { toolVersion } from './ci/fetch-tool.ts';
import { read } from './checks/lib/repo.ts';
import {
  ALLOW_LIST_QUERY,
  AUTH_ALLOW_LISTS,
  authAllowListCheck,
  checks,
  localAllowLists,
  memoryLine,
  run,
} from './doctor.ts';
import { AUTH_GUC_NAMES, localAuthGucs, settingsQuery } from './keycloak/auth-gucs.ts';

// B01b review round 1: execSync is the real one, wrapped so that one test can answer for it (below).
vi.mock('node:child_process', async (importOriginal) => {
  // Semgrep's TypeScript parser refuses `typeof import(...)` as a type argument, so the type is imported.
  const real = await importOriginal<typeof ChildProcess>();
  return { ...real, execSync: vi.fn(real.execSync) };
});

describe('the doctor (design 01 §5.2.1, 09 §2.3)', () => {
  const pkg = JSON.parse(read('package.json')) as {
    packageManager: string;
    devDependencies: Record<string, string>;
  };
  const pnpmPin = /^pnpm@([^+]+)/.exec(pkg.packageManager)?.[1] ?? '';
  // The command lines the doctor runs, each with the answer of a machine that has the whole toolchain.
  const answers: Record<string, string> = {
    'pnpm --version': pnpmPin,
    'git rev-parse --show-toplevel': 'C:/dev/cousj',
    'git rev-parse --path-format=absolute --git-common-dir': 'C:/dev/cousj/.git',
    'git config --get core.hooksPath': '.githooks',
    'gitleaks version': toolVersion('gitleaks'),
    'docker version --format "{{.Server.Version}}"': '29.0.1',
    'pnpm exec supabase --version': pkg.devDependencies['supabase'] ?? '',
  };

  // B03a adds Docker and the Supabase CLI, as the B01a stub announced (01 §5.2.5).
  // B01b (#100): the checks take their command runner, so this test runs no process: the real commands
  // (pnpm exec, Docker) took over 120 s under a busy machine. It runs the eight checks against a machine
  // that answers every command and one that answers none; run() itself is tested below.
  it('runs its eight checks and reports a detail for each', () => {
    for (const answer of [(line: string) => answers[line], () => undefined]) {
      const asked: string[] = [];
      const results = checks((line) => {
        asked.push(line);
        return answer(line);
      });
      expect(asked).toEqual(Object.keys(answers));
      expect(results.map((check) => check.name)).toEqual([
        'Node 24.12 or newer 24.x',
        expect.stringMatching(/^pnpm \d+\.\d+\.\d+$/),
        'repo at C:/dev/cousj',
        'hooks enabled',
        `gitleaks ${toolVersion('gitleaks')}`,
        '.wslconfig present',
        'Docker engine running',
        expect.stringMatching(/^Supabase CLI \d+\.\d+\.\d+$/),
      ]);
      for (const check of results) expect(check.detail).not.toBe('');
      expect(results[0]?.ok).toBe(true);
    }
  });

  it('passes the checks a command answers rightly, and fails them when it does not answer', () => {
    const ok = (answer: (line: string) => string | undefined): boolean[] =>
      checks(answer)
        .filter((check) => check.name !== '.wslconfig present')
        .map((check) => check.ok);
    expect(ok((line) => answers[line])).toEqual([true, true, true, true, true, true, true]);
    expect(ok(() => undefined)).toEqual([true, false, false, false, false, false, false]);
  });

  // B02a setup-tools (audit of 26 Nov 2026, T6): a build folder is a git worktree of C:/dev/cousj (S0-166), so
  // the doctor accepts a folder whose common git directory is C:/dev/cousj/.git, and no other clone.
  it('accepts a build folder (a git worktree of C:/dev/cousj), and refuses another clone', () => {
    const repo = (top: string, common: string): { ok: boolean; detail: string } | undefined =>
      checks((line) =>
        line === 'git rev-parse --show-toplevel'
          ? top
          : line === 'git rev-parse --path-format=absolute --git-common-dir'
            ? common
            : answers[line],
      ).find((check) => check.name === 'repo at C:/dev/cousj');
    expect(repo('C:/dev/cousj-wt-d', 'C:/dev/cousj/.git')).toEqual(
      expect.objectContaining({ ok: true, detail: 'C:/dev/cousj-wt-d' }),
    );
    expect(repo('C:/other/cousj', 'C:/other/cousj/.git')?.ok).toBe(false);
  });

  // B01b review round 1: `pnpm dev:doctor` calls checks() with no runner, so its commands must go through
  // run(), and so execSync. This test answers execSync itself, so no process starts.
  it('runs its commands through run() when it is given no runner', () => {
    const shell = vi.mocked(execSync);
    shell.mockClear();
    shell.mockImplementation((line: string) => {
      const answer = answers[line];
      if (answer === undefined) throw new Error(`no answer for ${line}`);
      return `${answer}
`;
    });
    try {
      const results = checks();
      expect(shell.mock.calls.map(([line]) => line)).toEqual(Object.keys(answers));
      expect(
        results.filter((check) => check.name !== '.wslconfig present').map((check) => check.ok),
      ).toEqual([true, true, true, true, true, true, true]);
    } finally {
      shell.mockReset();
    }
  });

  // This test's job is to start two real shells (cmd.exe on Windows), so it has its own limit, like the
  // other tests that start a process (#100): 0.2 to 0.9 s with every core busy, more under pnpm verify.
  it('runs a command line through the shell: its trimmed output, or undefined when it fails', () => {
    expect(run('echo ok')).toBe('ok');
    expect(run('exit 3')).toBeUndefined();
  }, 60_000);
});

// B09 review R1-3: `pnpm db:reset` drops the database-level sign-in allow-lists that both auth hooks read,
// and `pnpm dev:up` (tools/keycloak/auth-gucs.ts) sets them again. The doctor says so when the local
// database answers; when it does not, this check reports nothing and fails nothing.
describe('the doctor: the local sign-in allow-lists (B09 review R1-3)', () => {
  it('fails with the fix when the database answers and a list is unset', () => {
    const check = authAllowListCheck(() => '||');
    expect(check?.ok).toBe(false);
    expect(check?.detail).toContain('app.auth_allowed_providers');
    expect(check?.detail).toContain('app.auth_allowed_tids');
    expect(check?.detail).toContain('app.auth_allowed_email_domains');
    expect(check?.detail).toContain('pnpm dev:up');
    expect(check?.detail).toContain('node tools/keycloak/auth-gucs.ts');
    expect(authAllowListCheck(() => 'keycloak||demo.usj.test')?.detail).not.toContain(
      'app.auth_allowed_providers',
    );
  });

  it('passes when the three lists are set', () => {
    const check = authAllowListCheck(
      () => 'keycloak|11111111-1111-4111-8111-111111111111|demo.usj.test,net.demo.usj.test',
    );
    expect(check?.ok).toBe(true);
    expect(check?.detail).not.toBe('');
  });

  it('reports nothing when the local database does not answer', () => {
    expect(authAllowListCheck(() => undefined)).toBeUndefined();
  });

  it('asks the local database itself by default, without throwing', () => {
    const check = authAllowListCheck();
    if (check !== undefined) expect(check.name).toBe('local sign-in allow-lists');
  }, 60_000);
});

// The retro review of #80 (B01b, Mon 16 Nov 2026): the doctor kept its own copy of the three names and of
// the query, so a fourth allow-list added to tools/keycloak/auth-gucs.ts alone was never checked. Both now
// come from auth-gucs.ts.
describe('the doctor: one list of the allow-lists (retro review of #80, B01b)', () => {
  it('checks exactly the settings auth-gucs.ts sets, from the same list', () => {
    expect(AUTH_ALLOW_LISTS).toBe(AUTH_GUC_NAMES);
    expect(Object.keys(localAuthGucs())).toEqual([...AUTH_GUC_NAMES]);
  });

  it('reads them with the query auth-gucs.ts builds', () => {
    expect(ALLOW_LIST_QUERY).toBe(settingsQuery(AUTH_GUC_NAMES, "'|'"));
  });
});

// Round 1 of the retro lane (B01b, Mon 16 Nov 2026): the two tests above compare only the exported
// constants, so an inline query written again in the function that runs psql passed them. This test reads
// the command line the doctor really runs.
describe('the doctor: the query it sends (round 1 of the retro lane, B01b)', () => {
  it('runs psql in the local database container with the query auth-gucs.ts builds', () => {
    const calls: { file: string; args: readonly string[] }[] = [];
    const answer = localAllowLists((file, args) => {
      calls.push({ file, args });
      return ' keycloak|1111|usj.test \n';
    });
    expect(answer).toBe('keycloak|1111|usj.test');
    expect(calls).toHaveLength(1);
    expect(calls[0]?.file).toBe('docker');
    expect(calls[0]?.args.at(-2)).toBe('-c');
    expect(calls[0]?.args.at(-1)).toBe(settingsQuery(AUTH_GUC_NAMES, "'|'"));
  });

  it('gives undefined when the database does not answer', () => {
    expect(
      localAllowLists(() => {
        throw new Error('no container');
      }),
    ).toBeUndefined();
  });
});

// B02a (the audit of Thu 26 Nov 2026, T1): the doctor prints the free-memory reading of
// tools/checks/memory-check.ts as one more line. It is information: it is not one of the checks, so it can
// never fail the doctor. The numbers are fictitious.
describe('the doctor: the free-memory line (B02a)', () => {
  it('prints the reading as information', () => {
    const line = memoryLine(() => ({
      freeMb: 2048,
      totalMb: 16077,
      holders: [
        { name: 'chrome', mb: 3072, count: 24 },
        { name: 'node', mb: 2048, count: 14 },
      ],
    }));
    expect(line).toBe(
      'info  free memory              2.0 GB of 15.7 GB is free; top holders: chrome 3.0 GB (24), node 2.0 GB (14)',
    );
  });

  it('says so, and still fails nothing, when the reading fails', () => {
    expect(memoryLine(() => undefined)).toBe(
      'info  free memory              not read (the meter failed)',
    );
  });

  it('is not one of the checks, so it never changes the exit code', () => {
    expect(checks(() => undefined).map((check) => check.name)).not.toContain('free memory');
  });
});
