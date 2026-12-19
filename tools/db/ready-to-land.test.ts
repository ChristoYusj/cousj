// B02a: pnpm db:ready (design 09 §6.2), the "ready to land" helper of a database pull request. It renames the
// branch's added migrations above main's newest and every open pull request's version, regenerates the generated
// files when the local stack is up (or prints the commands), and prints what is left to commit (part 3 of 3: the
// run of the commands, the note's Source cell, the stale-name search and the summary). It is advisory:
// it never commits, pushes, merges or posts, and never edits a migration's content. The checks stay as they are.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  type Deps,
  GENERATED_STEPS,
  GH_BUDGET_MS,
  fetchOpenPrVersions,
  limitGh,
  nextVersion,
  parseStatus,
  planRenames,
  repoFromRemote,
  rewriteNoteSource,
  run,
} from './ready-to-land.ts';

const OWN_SHA = 'a'.repeat(40);
const OTHER_SHA = 'b'.repeat(40);
const DIR = 'supabase/migrations';
const mig = (version: string, rest = 'b40_reports'): string => `${DIR}/${version}_${rest}.sql`;

describe('nextVersion', () => {
  it('adds one second and keeps a valid timestamp', () => {
    expect(nextVersion('20261217233000')).toBe('20261217233001');
    expect(nextVersion('20261217235959')).toBe('20261218000000');
    expect(nextVersion('20261231235959')).toBe('20270101000000');
  });
  it('refuses a version that is not 14 digits, or not a real timestamp, or runs past year 9999', () => {
    expect(() => nextVersion('2026')).toThrow('not a real 14-digit version');
    expect(() => nextVersion('20271200000000')).toThrow('not a real 14-digit version');
    expect(() => nextVersion('20261318000000')).toThrow('not a real 14-digit version');
    expect(() => nextVersion('00500101000000')).toThrow('not a real 14-digit version');
    expect(() => nextVersion('99991231235959')).toThrow('not a real 14-digit version');
  });
});

describe('planRenames', () => {
  it('keeps a file already above main and every open PR', () => {
    expect(planRenames([mig('20261218000000')], ['20261217100000'], ['20261217120000'])).toEqual(
      [],
    );
  });

  it('renames a file at or below main, to the next free version above main', () => {
    expect(planRenames([mig('20261217090000')], ['20261217100000'], [])).toEqual([
      { from: mig('20261217090000'), to: mig('20261217100001') },
    ]);
  });

  it('goes above every open PR, with two open PRs and a gap between them', () => {
    const plan = planRenames(
      [mig('20261217100005')],
      ['20261217100000'],
      ['20261217100005', '20261217233000'],
    );
    expect(plan).toEqual([{ from: mig('20261217100005'), to: mig('20261217233001') }]);
  });

  it('gives two files of one second two different versions, in the order they had', () => {
    const plan = planRenames(
      [mig('20261218000000', 'b40_b'), mig('20261218000000', 'b40_a')],
      ['20261217100000'],
      [],
    );
    expect(plan).toEqual([
      { from: mig('20261218000000', 'b40_b'), to: mig('20261218000001', 'b40_b') },
    ]);
  });

  it('keeps the relative order of the branch own files when the first one moves', () => {
    const plan = planRenames(
      [
        mig('20261217090000', 'b40_a'),
        mig('20261217090500', 'b40_b'),
        mig('20261219000000', 'b40_c'),
      ],
      ['20261217100000'],
      [],
    );
    expect(plan).toEqual([
      { from: mig('20261217090000', 'b40_a'), to: mig('20261217100001', 'b40_a') },
      { from: mig('20261217090500', 'b40_b'), to: mig('20261217100002', 'b40_b') },
    ]);
  });

  it('never hands out a version another of its own files still holds', () => {
    const plan = planRenames(
      [mig('20261217090000', 'b40_a'), mig('20261217100001', 'b40_b')],
      ['20261217100000'],
      [],
    );
    const targets = plan.map((rename) => rename.to);
    expect(new Set(targets).size).toBe(targets.length);
    expect(targets).not.toContain(mig('20261217100001', 'b40_b'));
    expect(plan).toEqual([
      { from: mig('20261217090000', 'b40_a'), to: mig('20261217100002', 'b40_a') },
      { from: mig('20261217100001', 'b40_b'), to: mig('20261217100003', 'b40_b') },
    ]);
  });

  it('keeps nothing named in a way the check would refuse out of the plan', () => {
    expect(planRenames([`${DIR}/README.md`, `${DIR}/oops.sql`], ['20261217100000'], [])).toEqual(
      [],
    );
  });

  it('keeps the file when the base holds no migration at all', () => {
    expect(planRenames([mig('20261217090000')], [], [])).toEqual([]);
  });
});

describe('fetchOpenPrVersions', () => {
  const pull = (number: number, ref: string, repo = 'o/r'): object => ({
    number,
    head: { ref, repo: { full_name: repo } },
  });
  const files = (names: string[]): string =>
    JSON.stringify(names.map((filename) => ({ filename, status: 'added' })));
  const answer =
    (pulls: object[], byPull: Record<string, string>) =>
    (args: string[]): string => {
      const url = args.find((arg) => arg.startsWith('repos/')) ?? '';
      if (url.includes('/pulls?')) {
        return url.endsWith('&page=1') ? JSON.stringify(pulls) : '[]';
      }
      const found = Object.entries(byPull).find(([number]) =>
        url.includes(`/pulls/${number}/files`),
      );
      return found?.[1] ?? '[]';
    };

  it('reads the versions of the other open PRs, never its own, through read-only gh api calls', () => {
    const calls: string[][] = [];
    const inner = answer([pull(1, 'step/mine'), pull(2, 'step/other'), pull(3, 'step/docs')], {
      '1': files([mig('20261230000000')]),
      '2': files([mig('20261218000000'), 'README.md']),
      '3': files(['docs/notes/a.md']),
    });
    const gh = (args: string[]): string => {
      calls.push(args);
      return inner(args);
    };
    const result = fetchOpenPrVersions(gh, 'o/r', 'step/mine');
    expect(result).toEqual({ versions: ['20261218000000'], prs: 2, notes: [] });
    for (const args of calls) {
      expect(args[0]).toBe('api');
      expect(args).not.toContain('-X');
      expect(args).not.toContain('--method');
    }
  });

  it('knows its own PR by a head commit that is in its history, whatever the branch is called', () => {
    const sha = 'c'.repeat(40);
    const gh = answer(
      [{ number: 9, head: { ref: 'step/mine', sha, repo: { full_name: 'o/r' } } }],
      { '9': files([mig('20261218000000')]) },
    );
    expect(fetchOpenPrVersions(gh, 'o/r', 'HEAD', (head) => head === sha).versions).toEqual([]);
    expect(fetchOpenPrVersions(gh, 'o/r', 'HEAD', () => false).versions).toEqual([
      '20261218000000',
    ]);
  });

  it('ignores a fork pull request, whose files are untrusted, and says so', () => {
    const gh = answer([pull(2, 'x', 'someone/cousj'), pull(3, 'y')], {
      '2': files([mig('20991231000000')]),
      '3': files([mig('20261219000000')]),
    });
    const result = fetchOpenPrVersions(gh, 'o/r', 'mine');
    expect(result.versions).toEqual(['20261219000000']);
    expect(result.notes.join(' ')).toContain('1 pull request(s) from a fork were ignored');
  });

  it('ignores a pull request that names no head repository', () => {
    const gh = answer([{ number: 2, head: { ref: 'x' } }], { '2': files([mig('20991231000000')]) });
    expect(fetchOpenPrVersions(gh, 'o/r', 'mine').versions).toEqual([]);
  });

  it('drops a version that is not a real timestamp, and says so', () => {
    const gh = answer([pull(2, 'x')], {
      '2': files([mig('20271200000000'), mig('20261318000000'), mig('20261219000000')]),
    });
    const result = fetchOpenPrVersions(gh, 'o/r', 'mine');
    expect(result.versions).toEqual(['20261219000000']);
    expect(result.notes.join(' ')).toContain('2 migration version(s) that are not real timestamps');
  });

  it('pages the open pull requests past the first 100', () => {
    const many = Array.from({ length: 100 }, (_, index) => pull(100 + index, `b${String(index)}`));
    const gh = (args: string[]): string => {
      const url = args.find((arg) => arg.startsWith('repos/')) ?? '';
      if (url.includes('/pulls?')) {
        if (url.endsWith('&page=1')) return JSON.stringify(many);
        return url.endsWith('&page=2') ? JSON.stringify([pull(7, 'late')]) : '[]';
      }
      return url.includes('/pulls/7/files') ? files([mig('20261219000000')]) : '[]';
    };
    const result = fetchOpenPrVersions(gh, 'o/r', 'mine');
    expect(result.prs).toBe(101);
    expect(result.versions).toEqual(['20261219000000']);
  });

  it('pages the files of a pull request that holds 100 or more of them', () => {
    const page1 = JSON.stringify(
      Array.from({ length: 100 }, (_, index) => ({
        filename: `a/${String(index)}.md`,
        status: 'added',
      })),
    );
    const gh = (args: string[]): string => {
      const url = args.find((arg) => arg.startsWith('repos/')) ?? '';
      if (url.includes('/pulls?'))
        return url.endsWith('&page=1') ? JSON.stringify([pull(2, 'x')]) : '[]';
      if (url.endsWith('&page=1')) return page1;
      return files([mig('20261219000000')]);
    };
    expect(fetchOpenPrVersions(gh, 'o/r', 'mine').versions).toEqual(['20261219000000']);
  });

  it('warns when a pull request has more files than it reads', () => {
    const full = JSON.stringify(
      Array.from({ length: 100 }, (_, index) => ({
        filename: `a/${String(index)}.md`,
        status: 'added',
      })),
    );
    const gh = (args: string[]): string => {
      const url = args.find((arg) => arg.startsWith('repos/')) ?? '';
      if (url.includes('/pulls?'))
        return url.endsWith('&page=1') ? JSON.stringify([pull(2, 'x')]) : '[]';
      return full;
    };
    expect(fetchOpenPrVersions(gh, 'o/r', 'mine').notes.join(' ')).toContain(
      'pull request 2 has more than 500 files',
    );
  });

  it('ignores a removed migration and a name outside the migrations folder', () => {
    const gh = answer([pull(2, 'x')], {
      '2': JSON.stringify([
        { filename: mig('20261220000000'), status: 'removed' },
        { filename: `other/20261221000000_b40_x.sql`, status: 'added' },
        { filename: mig('20261222000000'), status: 'modified' },
      ]),
    });
    expect(fetchOpenPrVersions(gh, 'o/r', 'mine').versions).toEqual(['20261222000000']);
  });

  it('refuses an answer that is not the list it expects', () => {
    expect(() => fetchOpenPrVersions(() => '{"message":"nope"}', 'o/r', 'mine')).toThrow(
      'unexpected answer',
    );
  });
});

describe('repoFromRemote', () => {
  it('reads only github.com, not a host that merely contains the name', () => {
    expect(repoFromRemote('https://notgithub.com/a/b')).toBeNull();
    expect(repoFromRemote('https://github.com.evil.test/a/b')).toBeNull();
  });

  it('reads owner/name from the usual remote forms', () => {
    expect(repoFromRemote('https://github.com/christoyaz/cousj')).toBe('christoyaz/cousj');
    expect(repoFromRemote('https://github.com/christoyaz/cousj.git\n')).toBe('christoyaz/cousj');
    expect(repoFromRemote('git@github.com:christoyaz/cousj.git')).toBe('christoyaz/cousj');
  });
  it('returns null for anything else', () => {
    expect(repoFromRemote('https://example.com/a/b')).toBeNull();
    expect(repoFromRemote('')).toBeNull();
  });
});

describe('rewriteNoteSource', () => {
  const renames = [{ from: mig('20261217090000'), to: mig('20261218000001') }];
  it('renames the migration in a Source cell, with or without .sql', () => {
    const text =
      '| a | B40 | x | migration `20261217090000_b40_reports.sql`, and 20261217090000_b40_reports |';
    expect(rewriteNoteSource(text, renames)).toBe(
      '| a | B40 | x | migration `20261218000001_b40_reports.sql`, and 20261218000001_b40_reports |',
    );
  });
  it('does not touch a longer name that starts the same way, or another version', () => {
    const text = '20261217090000_b40_reports_v2.sql 20261217090001_b40_reports.sql';
    expect(rewriteNoteSource(text, renames)).toBe(text);
  });
  it('changes nothing when nothing was renamed', () => {
    expect(rewriteNoteSource('20261217090000_b40_reports', [])).toBe('20261217090000_b40_reports');
  });
});

describe('parseStatus', () => {
  it('reads -z output, taking a rename as its new path', () => {
    expect(parseStatus(' M a.ts\0R  new.sql\0old.sql\0?? b b.md\0')).toEqual([
      { state: ' M', path: 'a.ts' },
      { state: 'R ', path: 'new.sql' },
      { state: '??', path: 'b b.md' },
    ]);
  });
  it('reads an empty status', () => {
    expect(parseStatus('')).toEqual([]);
  });
});

describe('limitGh', () => {
  it('lets calls through inside the budget and refuses them after it', () => {
    let clock = 0;
    const gh = limitGh(
      () => 'ok',
      1000,
      () => clock,
    );
    expect(gh(['api', 'x'])).toBe('ok');
    clock = 1001;
    expect(() => gh(['api', 'x'])).toThrow('gh took more than 1 s');
  });
});

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);

/** A fake of everything the helper touches. `calls` records each git, gh and shell call. */
function fake(options: {
  base?: string[];
  disk?: string[];
  branch?: string;
  ghFails?: boolean;
  failMvAt?: number;
  openFile?: string;
  openRef?: string;
  openSha?: string;
  tracked?: boolean;
  /** Commits in this branch's history (what `merge-base --is-ancestor` accepts). */
  ancestors?: string[];
  upToDate?: boolean;
  stack?: boolean;
  failStep?: string;
  /** Notes by path: the ones the branch added, and the ones on main. */
  notes?: Record<string, string>;
  notesOnBase?: string[];
  grepHits?: string[];
  grepStatus?: number;
  status?: string;
  tick?: number;
}): {
  deps: Deps;
  calls: string[];
  out: string[];
  moved: string[][];
  written: Map<string, string>;
} {
  const calls: string[] = [];
  const out: string[] = [];
  const moved: string[][] = [];
  const written = new Map<string, string>();
  let clock = 0;
  const base = options.base ?? [mig('20261217100000', 'b39_old')];
  const deps: Deps = {
    root: '/repo',
    log: (line) => out.push(line),
    git: (args) => {
      calls.push(`git ${args.join(' ')}`);
      if (args[0] === 'fetch') return '';
      if (args[0] === 'ls-tree') {
        const names = args.includes('docs/notes') ? (options.notesOnBase ?? []) : base;
        return names.map((name) => `${name}\0`).join('');
      }
      if (args[0] === 'rev-parse') return `${options.branch ?? 'step/mine'}\n`;
      if (args[0] === 'merge-base') {
        const [, , commit] = args;
        if (commit === 'refs/remotes/origin/main') {
          if (options.upToDate === false) throw new Error('behind');
          return '';
        }
        if ((options.ancestors ?? [OWN_SHA]).includes(commit ?? '')) return '';
        throw new Error('not an ancestor');
      }
      if (args[0] === 'grep') {
        if (options.grepStatus !== undefined) {
          throw Object.assign(new Error('git grep failed'), { status: options.grepStatus });
        }
        if (options.grepHits === undefined) throw Object.assign(new Error('none'), { status: 1 });
        return options.grepHits.map((hit) => `${hit}\0`).join('');
      }
      if (args[0] === 'status') return options.status ?? '';
      if (args[0] === 'remote') return 'https://github.com/christoyaz/cousj\n';
      if (args[0] === 'ls-files') {
        if (options.tracked === false) throw new Error('untracked');
        return '';
      }
      if (args[0] === 'mv') {
        if (options.failMvAt === moved.length) throw new Error('index.lock exists');
        moved.push(args);
        return '';
      }
      throw new Error(`unexpected git ${args.join(' ')}`);
    },
    gh: (args) => {
      calls.push(`gh ${args.join(' ')}`);
      if (options.ghFails === true) throw new Error('gh: not found');
      const url = args.find((arg) => arg.startsWith('repos/')) ?? '';
      if (url.includes('/pulls?'))
        return JSON.stringify([
          {
            number: 7,
            head: {
              ref: options.openRef ?? 'step/other',
              sha: options.openSha ?? OTHER_SHA,
              repo: { full_name: 'christoyaz/cousj' },
            },
          },
        ]);
      return JSON.stringify([
        { filename: options.openFile ?? mig('20261218000000', 'b41_x'), status: 'added' },
      ]);
    },
    probe: (command) => {
      calls.push(`probe ${command}`);
      return options.stack === true;
    },
    sh: (command) => {
      calls.push(`sh ${command}`);
      return options.failStep !== undefined && command.includes(options.failStep) ? 2 : 0;
    },
    now: () => {
      clock += options.tick ?? 0;
      return clock;
    },
    listDir: (path) =>
      path === 'docs/notes'
        ? Object.keys(options.notes ?? {}).map(baseName)
        : (options.disk ?? ['20261217090000_b40_reports.sql']),
    readText: (path) => options.notes?.[path] ?? '',
    writeText: (path, text) => {
      written.set(path, text);
    },
    rename: (from, to) => {
      calls.push(`fs-rename ${from} ${to}`);
    },
  };
  return { deps, calls, out, moved, written };
}

const diskNames = (paths: string[]): string[] => paths.map(baseName);

describe('run', () => {
  it('renames above main and the open PR, git mv first, and prints the regeneration commands', () => {
    const f = fake({ disk: diskNames([mig('20261217090000'), mig('20261217100000', 'b39_old')]) });
    const status = run([], f.deps);
    expect(status).toBe(0);
    expect(f.moved).toEqual([['mv', '--', mig('20261217090000'), mig('20261218000001')]]);
    const text = f.out.join('\n');
    expect(text).toContain(`${mig('20261217090000')} -> ${mig('20261218000001')}`);
    expect(text).toContain('the local stack is not running');
    expect(text).toContain('CI will refuse');
    expect(f.calls.filter((call) => call.startsWith('sh '))).toEqual([]);
    for (const step of GENERATED_STEPS) expect(text).toContain(step.command);
  });

  it('goes on without the open PR list when gh is missing, and says that it did', () => {
    const f = fake({ ghFails: true, disk: diskNames([mig('20261217090000')]) });
    expect(run([], f.deps)).toBe(0);
    expect(f.moved).toEqual([['mv', '--', mig('20261217090000'), mig('20261217100001')]]);
    expect(f.out.join('\n')).toContain('open pull requests were not checked');
  });

  it('does not count its own pushed PR under another branch name as an open PR', () => {
    const f = fake({
      branch: 'HEAD',
      openRef: 'step/mine',
      openSha: OWN_SHA,
      openFile: mig('20261218000000', 'b40_reports'),
      disk: diskNames([mig('20261218000000', 'b40_reports')]),
    });
    expect(run([], f.deps)).toBe(0);
    expect(f.moved).toEqual([]);
  });

  it('does not count its own PR when commits were made since the push, under another branch name', () => {
    const pushed = 'e'.repeat(40);
    const f = fake({
      branch: 'local-name',
      openRef: 'step/mine',
      openSha: pushed,
      ancestors: [pushed],
      openFile: mig('20261218000000', 'b40_reports'),
      disk: diskNames([mig('20261218000000', 'b40_reports')]),
    });
    expect(run([], f.deps)).toBe(0);
    expect(f.moved).toEqual([]);
    expect(f.calls).toContain(`git merge-base --is-ancestor ${pushed} HEAD`);
  });

  it('never hands a head that is not 40 hex digits to git', () => {
    const f = fake({ openSha: '--upload-pack=x', disk: diskNames([mig('20261218000005')]) });
    run([], f.deps);
    expect(f.calls.some((call) => call.includes('--upload-pack'))).toBe(false);
  });

  it('gives up on gh once its time budget is spent, says so, and goes on with main only', () => {
    const f = fake({ tick: GH_BUDGET_MS, disk: diskNames([mig('20261217090000')]) });
    expect(run([], f.deps)).toBe(0);
    expect(f.out.join('\n')).toContain('open pull requests were not checked (gh took more than');
    expect(f.moved).toEqual([['mv', '--', mig('20261217090000'), mig('20261217100001')]]);
  });

  it('goes on with main only when the remote is not a GitHub one, and says so', () => {
    const f = fake({ disk: diskNames([mig('20261217090000')]) });
    const git = f.deps.git;
    f.deps.git = (args) => (args[0] === 'remote' ? 'https://example.com/a/b\n' : git(args));
    expect(run([], f.deps)).toBe(0);
    expect(f.calls.some((call) => call.startsWith('gh '))).toBe(false);
    expect(f.out.join('\n')).toContain('open pull requests were not checked (no GitHub remote)');
  });

  it('skips gh with --no-gh', () => {
    const f = fake({ disk: diskNames([mig('20261218000005')]) });
    run(['--no-gh'], f.deps);
    expect(f.calls.some((call) => call.startsWith('gh '))).toBe(false);
  });

  it('only prints the plan with --dry-run', () => {
    const f = fake({ disk: diskNames([mig('20261217090000')]) });
    expect(run(['--dry-run'], f.deps)).toBe(0);
    expect(f.moved).toEqual([]);
    expect(f.calls.filter((call) => call.startsWith('fs-rename'))).toEqual([]);
    expect(f.out.join('\n')).toContain('would rename');
  });

  it('renames an untracked file on disk when git mv cannot', () => {
    const f = fake({ tracked: false, disk: diskNames([mig('20261217090000')]) });
    run([], f.deps);
    expect(f.moved).toEqual([]);
    expect(f.calls).toContain(`fs-rename ${mig('20261217090000')} ${mig('20261218000001')}`);
  });

  it('reports a file the check would refuse by name, without renaming it', () => {
    const f = fake({ disk: ['oops.sql', baseName(mig('20261218000005'))] });
    run([], f.deps);
    expect(f.moved).toEqual([]);
    expect(f.out.join('\n')).toContain('oops.sql');
  });

  it('plans nothing and changes nothing when a version it must count past is not a real timestamp', () => {
    const f = fake({
      disk: diskNames([mig('20271200000000', 'b40_a'), mig('20271200000000', 'b40_b')]),
    });
    expect(run([], f.deps)).toBe(1);
    expect(f.moved).toEqual([]);
    expect(f.out.join('\n')).toContain('cannot plan the renames');
  });

  it('fetches origin main before it plans', () => {
    const f = fake({ disk: diskNames([mig('20261218000005')]) });
    run([], f.deps);
    const fetchAt = f.calls.indexOf('git fetch origin main');
    expect(fetchAt).toBeGreaterThanOrEqual(0);
    expect(f.calls.findIndex((call) => call.startsWith('git ls-tree'))).toBeGreaterThan(fetchAt);
  });

  it('ignores an open PR version more than a year past main, and says so', () => {
    const f = fake({
      openFile: mig('20991231000000', 'b41_x'),
      disk: diskNames([mig('20261217090000')]),
    });
    expect(run([], f.deps)).toBe(0);
    expect(f.moved).toEqual([['mv', '--', mig('20261217090000'), mig('20261217100001')]]);
    expect(f.out.join('\n')).toContain(
      '1 open PR version(s) more than a year past main were ignored',
    );
  });

  it('logs a rename only once it happened, and stops at the first failure', () => {
    const f = fake({
      failMvAt: 1,
      ghFails: true,
      disk: diskNames([mig('20261217090000', 'b40_a'), mig('20261217090500', 'b40_b')]),
    });
    expect(run([], f.deps)).toBe(1);
    const text = f.out.join('\n');
    expect(text).toContain(`renamed ${mig('20261217090500', 'b40_b')}`);
    expect(text).not.toContain(`renamed ${mig('20261217090000', 'b40_a')}`);
    expect(text).toContain(`could not rename ${mig('20261217090000', 'b40_a')}`);
  });

  it('still updates the notes for the renames that happened when a later rename fails', () => {
    const mine = 'docs/notes/b40-mine.md';
    const f = fake({
      failMvAt: 1,
      ghFails: true,
      disk: diskNames([mig('20261217090000', 'b40_a'), mig('20261217090500', 'b40_b')]),
      notes: { [mine]: '20261217090000_b40_a 20261217090500_b40_b' },
    });
    expect(run([], f.deps)).toBe(1);
    expect(f.written.get(mine)).toBe('20261217090000_b40_a 20261217100002_b40_b');
  });

  it('renames the last file first, so a rename that fails partway keeps the files in order', () => {
    const f = fake({
      failMvAt: 1,
      ghFails: true,
      disk: diskNames([mig('20261217090000', 'b40_a'), mig('20261217090500', 'b40_b')]),
    });
    expect(run([], f.deps)).toBe(1);
    // b went first (to ...100002); a (still ...090000) was not moved, so a still sorts before b.
    expect(f.moved).toEqual([
      ['mv', '--', mig('20261217090500', 'b40_b'), mig('20261217100002', 'b40_b')],
    ]);
  });

  it('compares the migrations of the branch with origin/main, not with HEAD', () => {
    const f = fake({ disk: diskNames([mig('20261218000005')]) });
    run([], f.deps);
    const lsTree = f.calls.find((call) => call.startsWith('git ls-tree')) ?? '';
    expect(lsTree).toContain(' refs/remotes/origin/main ');
  });

  it('never takes a version a file with an upper-case extension already holds', () => {
    const f = fake({
      ghFails: true,
      disk: [baseName(mig('20261217090000', 'b40_a')), '20261217100001_b40_other.SQL'],
    });
    run([], f.deps);
    expect(f.moved).toEqual([
      ['mv', '--', mig('20261217090000', 'b40_a'), mig('20261217100002', 'b40_a')],
    ]);
  });

  it('never commits, pushes, merges or posts, and makes no write call to gh', () => {
    const f = fake({ disk: diskNames([mig('20261217090000')]) });
    run([], f.deps);
    for (const call of f.calls) {
      expect(call).not.toMatch(/^git (commit|push|merge|add|tag|reset|checkout|rebase)( |$)/);
      if (call.startsWith('gh ')) expect(call).not.toMatch(/-X|--method|-f |-F |--field|--input/);
    }
    const source = readFileSync(new URL('./ready-to-land.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/['"](commit|push|merge)['"]/);
  });

  it('runs every generation step in order when the stack is up and the branch is current', () => {
    const f = fake({ stack: true, disk: diskNames([mig('20261218000005')]) });
    expect(run([], f.deps)).toBe(0);
    expect(f.calls.filter((call) => call.startsWith('sh ')).map((call) => call.slice(3))).toEqual(
      GENERATED_STEPS.map((step) => step.command),
    );
    expect(f.calls).toContain('probe supabase status');
  });

  it('runs only constant commands with no shell metacharacters', () => {
    for (const step of GENERATED_STEPS) expect(step.command).toMatch(/^[\w:./ -]+$/);
  });

  it('stops at the first failing step, names it, and still prints the summary', () => {
    const f = fake({ stack: true, failStep: 'rls:gen', disk: diskNames([mig('20261218000005')]) });
    expect(run([], f.deps)).toBe(1);
    expect(f.calls.filter((call) => call.startsWith('sh ')).at(-1)).toBe('sh pnpm rls:gen');
    const text = f.out.join('\n');
    expect(text).toContain('pnpm rls:gen failed');
    expect(text).toContain('left to commit');
  });

  it('does not regenerate on a branch behind main, and says to merge main first', () => {
    const f = fake({ stack: true, upToDate: false, disk: diskNames([mig('20261218000005')]) });
    expect(run([], f.deps)).toBe(0);
    expect(f.calls.filter((call) => call.startsWith('sh '))).toEqual([]);
    expect(f.calls).not.toContain('probe supabase status');
    expect(f.out.join('\n')).toContain('merge main');
  });

  it('does not regenerate with --dry-run, and changes no note', () => {
    const mine = 'docs/notes/b40-mine.md';
    const f = fake({
      stack: true,
      disk: diskNames([mig('20261217090000')]),
      notes: { [mine]: 'migration `20261217090000_b40_reports.sql`' },
    });
    expect(run(['--dry-run'], f.deps)).toBe(0);
    expect(f.calls.filter((call) => call.startsWith('sh '))).toEqual([]);
    expect(f.written.size).toBe(0);
    expect(f.out.join('\n')).toContain(`would update the Source cell in ${mine}`);
  });

  it('updates the Source cell of a note the branch added, never a landed note', () => {
    const mine = 'docs/notes/b40-mine.md';
    const landed = 'docs/notes/b39-landed.md';
    const f = fake({
      disk: diskNames([mig('20261217090000')]),
      notes: {
        [mine]: 'migration `20261217090000_b40_reports.sql`',
        [landed]: 'migration `20261217090000_b40_reports.sql`',
        'docs/notes/README.md': '20261217090000_b40_reports',
      },
      notesOnBase: [landed],
    });
    run([], f.deps);
    expect([...f.written.keys()]).toEqual([mine]);
    expect(f.written.get(mine)).toContain('20261218000001_b40_reports.sql');
  });

  it('lists the tracked files that still name an old migration name', () => {
    const f = fake({
      disk: diskNames([mig('20261217090000')]),
      grepHits: ['security/rpc-matrix.yaml', 'docs/generated/erd.md'],
    });
    run([], f.deps);
    const text = f.out.join('\n');
    expect(text).toContain('security/rpc-matrix.yaml');
    expect(text).toContain('docs/generated/erd.md (generated: it is rewritten by the commands)');
    expect(f.calls.find((call) => call.startsWith('git grep'))).toContain(
      '-e 20261217090000_b40_reports',
    );
  });

  it('says so when the search for old names itself fails', () => {
    const f = fake({ disk: diskNames([mig('20261217090000')]), grepStatus: 128 });
    expect(run([], f.deps)).toBe(0);
    expect(f.out.join('\n')).toContain('could not search for files that still name an old version');
  });

  it('prints what is left to commit, generated files marked, and a clean tree as nothing', () => {
    const f = fake({
      disk: diskNames([mig('20261218000005')]),
      status: ' M packages/api-client/src/database.types.ts\0?? supabase/migrations/x.sql\0',
    });
    run([], f.deps);
    const text = f.out.join('\n');
    expect(text).toContain('packages/api-client/src/database.types.ts (generated)');
    expect(text).toContain('supabase/migrations/x.sql');
    const clean = fake({ disk: diskNames([mig('20261218000005')]) });
    run([], clean.deps);
    expect(clean.out.join('\n')).toContain('left to commit: nothing');
  });

  it('refuses an unknown flag', () => {
    const f = fake({});
    expect(run(['--wat'], f.deps)).toBe(1);
    expect(f.out.join('\n')).toContain('unknown option');
  });

  it('reports a base it cannot read, with the fix', () => {
    const f = fake({});
    f.deps.git = () => {
      throw new Error('boom');
    };
    expect(run([], f.deps)).toBe(1);
    expect(f.out.join('\n')).toContain('cannot fetch origin main');
  });
});
