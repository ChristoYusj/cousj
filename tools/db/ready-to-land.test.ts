// B02a: pnpm db:ready (design 09 §6.2), the "ready to land" helper of a database pull request (part 1 of 3). It
// renames the branch's added migrations above main's newest version and prints the commands that regenerate the
// generated files. It is advisory: it never commits, pushes, merges or posts, and never edits a migration's content.
// The checks stay as they are. Later parts add the open PRs' versions, the run of the commands and a summary.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type Deps, GENERATED_STEPS, nextVersion, planRenames, run } from './ready-to-land.ts';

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
  it('keeps a file already above main', () => {
    expect(planRenames([mig('20261218000000')], ['20261217100000'])).toEqual([]);
  });

  it('renames a file at or below main, to the next free version above main', () => {
    expect(planRenames([mig('20261217090000')], ['20261217100000'])).toEqual([
      { from: mig('20261217090000'), to: mig('20261217100001') },
    ]);
  });

  it('gives two files of one second two different versions, in the order they had', () => {
    const plan = planRenames(
      [mig('20261218000000', 'b40_b'), mig('20261218000000', 'b40_a')],
      ['20261217100000'],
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
    expect(planRenames([`${DIR}/README.md`, `${DIR}/oops.sql`], ['20261217100000'])).toEqual([]);
  });

  it('keeps the file when the base holds no migration at all', () => {
    expect(planRenames([mig('20261217090000')], [])).toEqual([]);
  });
});

/** A fake of everything the helper touches. `calls` records each git call. */
function fake(options: {
  base?: string[];
  disk?: string[];
  failMvAt?: number;
  tracked?: boolean;
}): {
  deps: Deps;
  calls: string[];
  out: string[];
  moved: string[][];
} {
  const calls: string[] = [];
  const out: string[] = [];
  const moved: string[][] = [];
  const base = options.base ?? [mig('20261217100000', 'b39_old')];
  const deps: Deps = {
    root: '/repo',
    log: (line) => out.push(line),
    git: (args) => {
      calls.push(`git ${args.join(' ')}`);
      if (args[0] === 'fetch') return '';
      if (args[0] === 'ls-tree') {
        return base.map((name) => `${name}\0`).join('');
      }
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
    listDir: () => options.disk ?? ['20261217090000_b40_reports.sql'],
    rename: (from, to) => {
      calls.push(`fs-rename ${from} ${to}`);
    },
  };
  return { deps, calls, out, moved };
}

const baseName = (path: string): string => path.slice(path.lastIndexOf('/') + 1);
const diskNames = (paths: string[]): string[] => paths.map(baseName);

describe('run', () => {
  it('renames above main, git mv first, and prints the regeneration commands', () => {
    const f = fake({ disk: diskNames([mig('20261217090000'), mig('20261217100000', 'b39_old')]) });
    const status = run([], f.deps);
    expect(status).toBe(0);
    expect(f.moved).toEqual([['mv', '--', mig('20261217090000'), mig('20261217100001')]]);
    const text = f.out.join('\n');
    expect(text).toContain(`${mig('20261217090000')} -> ${mig('20261217100001')}`);
    expect(text).toContain('local stack up');
    expect(text).toContain('CI will refuse');
    for (const step of GENERATED_STEPS) expect(text).toContain(step.command);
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
    expect(f.calls).toContain(`fs-rename ${mig('20261217090000')} ${mig('20261217100001')}`);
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

  it('logs a rename only once it happened, and stops at the first failure', () => {
    const f = fake({
      failMvAt: 1,
      disk: diskNames([mig('20261217090000', 'b40_a'), mig('20261217090500', 'b40_b')]),
    });
    expect(run([], f.deps)).toBe(1);
    const text = f.out.join('\n');
    expect(text).toContain(`renamed ${mig('20261217090000', 'b40_a')}`);
    expect(text).not.toContain(`renamed ${mig('20261217090500', 'b40_b')}`);
    expect(text).toContain(`could not rename ${mig('20261217090500', 'b40_b')}`);
  });

  it('never commits, pushes, merges or posts', () => {
    const f = fake({ disk: diskNames([mig('20261217090000')]) });
    run([], f.deps);
    for (const call of f.calls) {
      expect(call).not.toMatch(/^git (commit|push|merge|add|tag|reset|checkout|rebase)( |$)/);
    }
    const source = readFileSync(new URL('./ready-to-land.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/['"](commit|push|merge)['"]/);
  });

  it('renames the last file first, so a rename that fails partway keeps the files in order', () => {
    const f = fake({
      failMvAt: 1,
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
      disk: [baseName(mig('20261217090000', 'b40_a')), '20261217100001_b40_other.SQL'],
    });
    run([], f.deps);
    expect(f.moved).toEqual([
      ['mv', '--', mig('20261217090000', 'b40_a'), mig('20261217100002', 'b40_a')],
    ]);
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
