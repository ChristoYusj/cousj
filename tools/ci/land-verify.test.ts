// The lander's check of a carry-over line against GitHub's compare API (`verifyCarryOver`, and `gather` calling it):
// part 2a of 3 of the student's audit of Thu 17 Dec 2026, item 2 (part 1 pins what `decide` does with a checked one).
import { describe, expect, it } from 'vitest';
import { type Api, land, verifyCarryOver } from './land.ts';

const SHA = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const MAIN_TIP = 'c'.repeat(40);
const MERGED = 'd'.repeat(40);
const LANDER_USER = { login: 'ChristoYusj', id: 232510318, type: 'User' } as const;
const missing = `no owner comment line "Critique: <model>, clean, on head ${SHA}" by a model other than the author (sonnet)`;

// A fake compare API: answers by path.
const file = (over: Record<string, unknown>): Record<string, unknown> => ({
  filename: 'docs/notes/x.md',
  status: 'modified',
  additions: 1,
  deletions: 1,
  changes: 2,
  patch: '@@ -1 +1 @@\n-old\n+new',
  ...over,
});
const cmpPath = (base: string, head: string, page = 1, per = 100): string =>
  `GET /repos/o/r/compare/${base}...${head}?per_page=${String(per)}&page=${String(page)}`;
const cmp = (
  files: Record<string, unknown>[],
  commits: { sha: string; parents: { sha: string }[] }[] = [{ sha: SHA, parents: [{ sha: OLD }] }],
  over: Record<string, unknown> = {},
): Record<string, unknown> => ({
  status: 'ahead',
  ahead_by: commits.length,
  behind_by: 0,
  total_commits: commits.length,
  commits,
  files,
  ...over,
});
function api(answers: Record<string, unknown>): Api {
  return (method, path) => {
    const key = `${method} ${path}`;
    if (!(key in answers)) return Promise.reject(new Error(`unexpected ${key}`));
    return Promise.resolve(answers[key]);
  };
}
const verify = (
  answers: Record<string, unknown>,
  kinds: string[],
): ReturnType<typeof verifyCarryOver> =>
  verifyCarryOver(api(answers), 'o/r', OLD, SHA, kinds as never);
const patchOf = (...lines: string[]): string => `@@ -1,3 +1,3 @@\n${lines.join('\n')}`;

describe('verifyCarryOver: comment-only (Markdown that is not a rule file)', () => {
  const kinds = ['comment-only'];
  const one = (f: Record<string, unknown>): Record<string, unknown> => ({
    [cmpPath(OLD, SHA)]: cmp([f]),
  });

  it('accepts a docs note, whatever it says', async () => {
    expect(await verify(one(file({})), kinds)).toEqual({ ok: true });
    expect(await verify(one(file({ filename: 'README.md' })), kinds)).toEqual({ ok: true });
  });

  it('accepts identical heads', async () => {
    expect(
      await verify({ [cmpPath(OLD, SHA)]: cmp([], [], { status: 'identical' }) }, kinds),
    ).toEqual({ ok: true });
  });

  it('refuses the #367 change: a type annotation in a test file', async () => {
    const patch = patchOf(
      '-  const camera = jest.fn();',
      '+  const camera: jest.Mock = jest.fn();',
    );
    const result = await verify(one(file({ filename: 'a/Pin.test.tsx', patch })), kinds);
    expect(result).toEqual({ ok: false, why: '`a/Pin.test.tsx` changes more than comments' });
  });

  // Four review rounds found a way past every reading of code comments short of a real parser (template literals,
  // block comments, JSX text, escaped strings, dollar quotes, quoted identifiers): code is never comment-only.
  it.each([
    ['a TypeScript line comment', 'tools/ci/a.ts', patchOf('+// a note')],
    ['a block comment closer', 'tools/ci/a.ts', patchOf('+// */')],
    ['a JavaScript line comment', 'apps/mobile/__mocks__/a.js', patchOf('+// shown text')],
    ['a JSX comment line', 'a/Screen.tsx', patchOf(' <Text>', '+  // TODO', ' </Text>')],
    ['a SQL comment', 'supabase/migrations/1_a.sql', patchOf('+-- a note')],
    ['a blank line of code', 'tools/ci/a.ts', patchOf('+')],
  ])('refuses %s', async (_name, filename, patch) => {
    expect((await verify(one(file({ filename, patch })), kinds)).ok).toBe(false);
  });

  it.each([
    ['an added file', { status: 'added' }],
    ['a removed file', { status: 'removed' }],
    ['a renamed file', { status: 'renamed', previous_filename: 'docs/notes/y.md' }],
    ['a rule file', { filename: 'CLAUDE.md' }],
    ['a design doc', { filename: 'docs/design/08-security.md' }],
    ['a concept doc', { filename: 'docs/concept/APP-CONCEPT.md' }],
    ['CONTRIBUTING.md', { filename: 'CONTRIBUTING.md' }],
    ['a nested CLAUDE.md', { filename: 'apps/CLAUDE.md' }],
    ['SECURITY.md', { filename: 'SECURITY.md' }],
    ['a README of a critical folder', { filename: 'supabase/migrations/README.md' }],
    ['the demo script', { filename: 'docs/presentation/demo-script.md' }],
    ['a runbook', { filename: 'docs/runbooks/staging-host.md' }],
    ['a hook folder file', { filename: '.githooks/README.md' }],
    ['a workflow', { filename: '.github/workflows/x.md' }],
    ['a Claude setting', { filename: '.claude/skills/x/SKILL.md' }],
    ['a YAML file', { filename: 'security/rls-matrix.yaml', patch: patchOf('+# note') }],
    ['a JSON file', { filename: 'package.json', patch: patchOf('+  "a": 1') }],
    ['an upper-case extension', { filename: 'docs/notes/x.MD' }],
  ])('refuses %s', async (_name, over) => {
    expect((await verify(one(file(over)), kinds)).ok).toBe(false);
  });

  it('writes no markup or mention of a file name into its reason', async () => {
    const result = await verify(
      one(file({ filename: 'a/`b`\n@x.ts', patch: patchOf('+x()') })),
      kinds,
    );
    expect(result.why).toBe('`a/?b???x.ts` changes more than comments');
  });
});

describe('verifyCarryOver: rename', () => {
  const kinds = ['rename'];
  const renamed = (over: Record<string, unknown> = {}): Record<string, unknown> =>
    file({
      filename: 'supabase/migrations/20261217020000_b29_x.sql',
      previous_filename: 'supabase/migrations/20261217018000_b29_x.sql',
      status: 'renamed',
      additions: 0,
      deletions: 0,
      changes: 0,
      patch: undefined,
      ...over,
    });
  const one = (f: Record<string, unknown>): Record<string, unknown> => ({
    [cmpPath(OLD, SHA)]: cmp([f]),
  });

  // The migrations at both heads: `supabase` runs them in version order, so a rename must keep the order.
  const listing = (ref: string, names: string[]): Record<string, unknown> => ({
    [`GET /repos/o/r/contents/supabase/migrations?ref=${ref}`]: names.map((name) => ({
      name,
      sha: name.slice(15), // the blob id: one per content (the slug here)
    })),
  });
  const migrations = (other: string, version: string): Record<string, unknown> => ({
    ...listing(OLD, ['20261217018000_b29_x.sql', '20261217019000_b29_y.sql', 'README.md']),
    ...listing(SHA, [other, `${version}_b29_x.sql`, 'README.md']),
  });

  it('accepts a 100%-similar migration rename that changes the version only', async () => {
    const answers = {
      ...one(renamed()),
      ...migrations('20261217019000_b29_y.sql', '20261217018500'),
    };
    expect(await verify(answers, kinds)).toEqual({ ok: true });
  });

  it('refuses a rename that moves a migration past another: the files are the same, the database is not', async () => {
    const answers = {
      ...one(renamed()),
      ...migrations('20261217019000_b29_y.sql', '20261217020000'),
    };
    expect(await verify(answers, kinds)).toEqual({
      ok: false,
      why: 'a migration rename changes the order the migrations run in',
    });
  });

  it('refuses a rename past a migration of the same slug, and one that changes a file Git calls binary', async () => {
    const same = (name: string, sha: string) => ({ name, sha });
    const at = (
      ref: string,
      entries: { name: string; sha: string }[],
    ): Record<string, unknown> => ({
      [`GET /repos/o/r/contents/supabase/migrations?ref=${ref}`]: entries,
    });
    const moved = renamed({
      filename: 'supabase/migrations/20261217020000_b29_x.sql',
      previous_filename: 'supabase/migrations/20261217010000_b29_x.sql',
    });
    const swap = {
      ...one(moved),
      ...at(OLD, [same('20261217010000_b29_x.sql', 'A'), same('20261217015000_b29_x.sql', 'B')]),
      ...at(SHA, [same('20261217015000_b29_x.sql', 'B'), same('20261217020000_b29_x.sql', 'A')]),
    };
    expect((await verify(swap, kinds)).why).toBe(
      'a migration rename changes the order the migrations run in',
    );
    const edited = {
      ...one(renamed()),
      ...at(OLD, [same('20261217018000_b29_x.sql', 'A')]),
      ...at(SHA, [same('20261217020000_b29_x.sql', 'Z')]),
    };
    expect((await verify(edited, kinds)).ok).toBe(false);
  });

  it('refuses an answer without its file list or commit count instead of reading it as empty', async () => {
    const bare = { status: 'ahead', total_commits: 1, commits: [{ sha: SHA, parents: [] }] };
    await expect(verify({ [cmpPath(OLD, SHA)]: bare }, ['comment-only'])).rejects.toThrow();
    const files = { ...bare, files: [], total_commits: undefined };
    await expect(verify({ [cmpPath(OLD, SHA)]: files }, ['comment-only'])).rejects.toThrow();
  });

  it.each([
    ['a rename with edits', { changes: 2, additions: 1, deletions: 1 }],
    ['a rename of another file', { filename: 'docs/a.md', previous_filename: 'docs/b.md' }],
    ['a rename into another slug', { filename: 'supabase/migrations/20261217020000_other.sql' }],
    ['a plain edit', { status: 'modified' }],
  ])('refuses %s', async (_name, over) => {
    expect((await verify(one(renamed(over)), kinds)).ok).toBe(false);
  });
});

describe('verifyCarryOver: a merge commit in the range', () => {
  const merge = { sha: MERGED, parents: [{ sha: OLD }, { sha: MAIN_TIP }] };

  it.each([
    ['comment-only', 'docs/a.md'],
    ['rename', 'supabase/migrations/20261217020000_x.sql'],
  ])(
    'refuses a merge commit in a %s range (git merge -s ours keeps the other tree)',
    async (kind, name) => {
      const renamed = {
        filename: name,
        previous_filename: name.replace('020000', '018000'),
        status: 'renamed',
        changes: 0,
        additions: 0,
        deletions: 0,
      };
      const f = file(kind === 'rename' ? renamed : { filename: name });
      const result = await verify({ [cmpPath(OLD, SHA)]: cmp([f], [merge]) }, [kind]);
      expect(result.ok).toBe(false);
    },
  );

  it('does not check a merge of main yet (part 2b)', async () => {
    const result = await verify({ [cmpPath(OLD, SHA)]: cmp([file({})], [merge]) }, [
      'merge of main',
    ]);
    expect(result.ok).toBe(false);
  });
});

describe('verifyCarryOver: the range itself', () => {
  it.each(['behind', 'diverged'])(
    'refuses a reviewed head that is not an ancestor (%s)',
    async (status) => {
      expect(
        await verify({ [cmpPath(OLD, SHA)]: cmp([], [], { status }) }, ['comment-only']),
      ).toEqual({ ok: false, why: 'the reviewed head is not an ancestor of the landed head' });
    },
  );

  const named = (from: number, count: number): Record<string, unknown>[] =>
    Array.from({ length: count }, (_v, i) => file({ filename: `docs/n${String(from + i)}.md` }));

  it('refuses a range too big to check: 300 files, or more commits than the pages hold', async () => {
    // Files listed 100 to a page.
    const paged = {
      [cmpPath(OLD, SHA, 1)]: cmp(named(0, 100)),
      [cmpPath(OLD, SHA, 2)]: cmp(named(100, 100)),
      [cmpPath(OLD, SHA, 3)]: cmp(named(200, 100)),
    };
    expect(await verify(paged, ['comment-only'])).toEqual({
      ok: false,
      why: 'the diff is too large to check',
    });
    // GitHub's own cap: the first page already holds 300 files (a hand-fixed file may stand at the 301st).
    expect(await verify({ [cmpPath(OLD, SHA, 1)]: cmp(named(0, 300)) }, ['comment-only'])).toEqual({
      ok: false,
      why: 'the diff is too large to check',
    });
    expect(
      (
        await verify({ [cmpPath(OLD, SHA)]: cmp([file({})], undefined, { total_commits: 400 }) }, [
          'comment-only',
        ])
      ).why,
    ).toBe('the diff is too large to check');
  });

  it('reads a file list GitHub repeats on every page once, and does not call 150 files too large', async () => {
    const same = named(0, 150);
    expect(
      await verify({ [cmpPath(OLD, SHA, 1)]: cmp(same), [cmpPath(OLD, SHA, 2)]: cmp(same, []) }, [
        'comment-only',
      ]),
    ).toEqual({ ok: true });
  });
});

describe('land: checks the carry-over with the compare API before it lets a head land', () => {
  const critique = `Critique: Opus, clean, on head ${OLD}`;
  const carry = `carry-over: comment-only diff since ${OLD}`;
  const done = (id: number): Record<string, unknown> => ({
    workflow_runs: [
      {
        id,
        status: 'completed',
        conclusion: 'success',
        created_at: '2026-12-17T10:00:00Z',
        pull_requests: [{ number: 7 }],
      },
    ],
  });
  const runs = `head_sha=${SHA}&event=pull_request&per_page=100`;
  const base = (comments: string[], compare: Record<string, unknown>): Api => {
    const answers: Record<string, unknown> = {
      'GET /repos/o/r/pulls/7': {
        state: 'open',
        draft: false,
        merged: false,
        base: { ref: 'main', repo: { full_name: 'o/r' } },
        head: { sha: SHA, repo: { full_name: 'o/r' } },
        user: LANDER_USER,
        labels: [],
        author_association: 'OWNER',
        body: 'Author: Sonnet',
      },
      [`GET /repos/o/r/actions/workflows/pr-checks.yml/runs?${runs}`]: done(11),
      [`GET /repos/o/r/actions/workflows/labeler.yml/runs?${runs}`]: done(21),
      'GET /repos/o/r/actions/runs/11/jobs?filter=latest&per_page=100': {
        jobs: [{ name: 'ci-ok', status: 'completed', conclusion: 'success' }],
      },
      'GET /repos/o/r/issues/7/comments?per_page=100&page=1': comments.map((body) => ({
        author_association: 'OWNER',
        user: LANDER_USER,
        body,
      })),
      ...compare,
    };
    return (method, path, body) => {
      if (method !== 'GET') return Promise.resolve(body ?? {});
      const key = `${method} ${path}`;
      if (!(key in answers)) return Promise.reject(new Error(`unexpected ${key}`));
      return Promise.resolve(answers[key]);
    };
  };
  const env = {
    COMMENT_BODY: `/land ${SHA}`,
    AUTHOR_ASSOCIATION: 'OWNER',
    COMMENT_LOGIN: 'ChristoYusj',
    COMMENT_USER_ID: '232510318',
    PR_NUMBER: '7',
    GH_REPO: 'o/r',
    RUN_URL: 'https://github.com/o/r/actions/runs/99',
  };

  it('lands a comment-only carry-over whose diff the compare API shows is comment-only', async () => {
    const compare = { [cmpPath(OLD, SHA)]: cmp([file({})]) };
    expect(await land(env, base([critique, carry], compare))).toEqual({ sha: SHA });
  });

  it('refuses one whose diff changes code, and names the file', async () => {
    const compare = {
      [cmpPath(OLD, SHA)]: cmp([file({ filename: 'src/a.ts', patch: patchOf('+x()') })]),
    };
    expect(await land(env, base([critique, carry], compare))).toEqual({
      refused: [
        missing,
        `the carry-over since ${OLD} does not hold: \`src/a.ts\` changes more than comments`,
      ],
    });
  });

  it('checks only the newest four carry-over lines, so a pile of old ones costs no API calls', async () => {
    const others = ['1', '2', '3', '4'].map(
      (c) => `carry-over: comment-only diff since ${c.repeat(40)}`,
    );
    const compare = { [cmpPath(OLD, SHA)]: cmp([file({})]) };
    // The line for the critiqued head is among the newest four: it lands.
    expect(await land(env, base([critique, ...others, carry], compare))).toEqual({ sha: SHA });
    // It is the fifth newest: never checked, so the critique of that head does not count.
    expect(await land(env, base([critique, carry, ...others], compare))).toEqual({
      refused: [missing, `the carry-over since ${OLD} does not hold: it was not checked`],
    });
  });

  it('refuses a carry-over to a commit GitHub does not know, instead of failing the run', async () => {
    // No compare answer: the fake API rejects it, as GitHub answers 404 for an unknown SHA.
    expect(await land(env, base([critique, carry], {}))).toEqual({
      refused: [
        missing,
        `the carry-over since ${OLD} does not hold: GitHub could not compare the two heads`,
      ],
    });
  });
});
