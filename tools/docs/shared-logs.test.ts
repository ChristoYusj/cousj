// The shared logs only grow (CLAUDE.md, How work is built: the shared files; #247, #258): a pull request never drops a
// row that its base holds, and a merge never drops a row of either side. Every case of checkSharedLogs runs on a real
// temporary repository: a `main` with the logs, then a branch.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  checkSharedLogs,
  markdownRows,
  report,
  reworded,
  SHARED_LOGS,
  yamlRows,
} from './shared-logs.ts';

const DECISIONS = 'docs/decisions-log.md';
const USAGE = 'docs/AI-USAGE.md';
const CHANGES = 'CHANGELOG.md';
const STATUS = 'docs/steps-status.yaml';

const GIT_CASE_MS = 30_000;

describe('markdownRows: the rows of a log', () => {
  it('takes table rows by their cells, so padding does not count, and skips the separator', () => {
    const narrow = '| Date | Id |\n| --- | --- |\n| Tue 15 Dec 2026 | S0-1 |\n';
    const wide =
      '| Date            | Id   |\n| :-------------- | ---- |\n|  Tue 15 Dec 2026 | S0-1 |\n';
    expect([...markdownRows(narrow)]).toEqual(['|Date|Id|', '|Tue 15 Dec 2026|S0-1|']);
    expect(markdownRows(wide)).toEqual(markdownRows(narrow));
  });

  it('takes a list item with its wrapped lines as one row, so re-wrapping does not count', () => {
    const one =
      '## Added\n\n- B30: the typed search reads,\n  parsed by schemas.\n- B34: inbox titles.\n';
    const two =
      '## Added\n\n- B30: the typed search\n  reads, parsed by\n  schemas.\n\n* B34: inbox titles.\n';
    expect([...markdownRows(one)]).toEqual([
      '- B30: the typed search reads, parsed by schemas.',
      '- B34: inbox titles.',
    ]);
    expect(markdownRows(two)).toEqual(markdownRows(one));
  });

  it('ignores headings and paragraphs, which a pull request may reword', () => {
    expect([...markdownRows('# Log\n\nSome text\nwrapped.\n\n1. A numbered item\n')]).toEqual([
      '- A numbered item',
    ]);
  });
});

describe('reworded: the same row in other words, or another row', () => {
  const row = (text: string): string => `|Wed 9 Dec 2026|B25|${text}|`;
  const long =
    'Decided by Claude (B25 part 3): the app depends on expo-notifications 57.0.25 through ADR 0012, with the native side behind PushPort';

  it('keeps a row whose number or file changed, or that lost a duplicated tail', () => {
    expect(reworded(row(long), row(long.replace('0012', '0014')))).toBe(true);
    expect(reworded(row(`${long}|a.sql`), row(`${long}|b.sql`))).toBe(true);
    expect(reworded(row(`${long} the app depends on expo`), row(long))).toBe(true);
    expect(reworded(`- B25 ${long}`, `- B25 ${long.replace('0012', '0014')}`)).toBe(true);
    expect(reworded('step B01', 'step B01')).toBe(true);
    expect(reworded('|Date|Id|', '|Date|Id|')).toBe(true);
  });

  it('tells apart another row of the same day and step, or of another day or step', () => {
    expect(
      reworded(
        row('Cloud lane 3: B38 part 1a, the trip-day columns of trips and bookings'),
        row('Cloud lane 3: B38 part 1d, the contests table and its rules for disputes'),
      ),
    ).toBe(false);
    expect(reworded(row(long), `|Thu 10 Dec 2026|B25|${long}|`)).toBe(false);
    expect(reworded(`- B25 ${long}`, `- B26 ${long}`)).toBe(false);
    expect(reworded('step B01', 'step B02')).toBe(false);
  });
});

describe('yamlRows: the entries of the step status file', () => {
  it('takes each step and each split part by its id, not its status or notes', () => {
    const text = [
      'version: 1',
      'split:',
      '  B01:',
      '    - id: B01a',
      "      title: 'Rails'",
      'steps:',
      '  B00:',
      '    status: done',
      '  B01a:',
      '    status: in-progress',
      '',
    ].join('\n');
    expect([...yamlRows(text)]).toEqual(['split B01 B01a', 'step B00', 'step B01a']);
  });

  it('reads an empty or odd file as no rows, and refuses one that does not parse', () => {
    expect([...yamlRows('')]).toEqual([]);
    expect([...yamlRows('version: 1\nsplit: [x]\nsteps: [y]\n')]).toEqual([]);
    expect([...yamlRows('split:\n  B01: [x, {title: t}]\n')]).toEqual([]);
    expect(() => yamlRows('steps: [\n')).toThrow();
  });
});

let root = '';
let env: NodeJS.ProcessEnv = {};
let dirs: string[] = [];
const isGitVariable = (name: string): boolean => /^GIT_/i.test(name);
const saved = Object.fromEntries(
  Object.keys(process.env)
    .filter(isGitVariable)
    .map((name) => [name, process.env[name]]),
);

const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim();

function write(path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}

function commit(message: string): string {
  git('add', '--all');
  git('commit', '--quiet', '--allow-empty', '-m', message);
  return git('rev-parse', 'HEAD');
}

const table = (...rows: string[]): string =>
  ['# Decisions log', '', '| Date | Id | Decision |', '| --- | --- | --- |', ...rows, ''].join(
    '\n',
  );
const usage = (...rows: string[]): string =>
  ['# AI use', '', '| Date | Step | What |', '| --- | --- | --- |', ...rows, ''].join('\n');
const changes = (...items: string[]): string =>
  ['# Changelog', '', '## [Unreleased]', '', ...items, ''].join('\n');
const status = (...steps: string[]): string =>
  ['version: 1', 'steps:', ...steps.flatMap((id) => [`  ${id}:`, '    status: done']), ''].join(
    '\n',
  );

const ROW_A = '| Mon 14 Dec 2026 | A | the first decision |';
const ROW_B = '| Tue 15 Dec 2026 | B | a decision main gained |';
const ROW_C = '| Tue 15 Dec 2026 | C | the branch decision |';

/** `main` with one row in each log, then the branch `step` cut from it. Returns main's commit. */
function mergedMain(): string {
  write(DECISIONS, table(ROW_A));
  write(USAGE, usage('| Mon 14 Dec 2026 | B01 | the rails |'));
  write(CHANGES, changes('- B01: the rails.'));
  write(STATUS, status('B01'));
  const base = commit('docs: the logs');
  git('checkout', '--quiet', '-b', 'step');
  return base;
}

/** Main moves on with ROW_B, and `step` merges it (with `-s ours` when `drop` is set: main's rows are lost). */
function mainGainsRowB(): string {
  git('checkout', '--quiet', 'main');
  write(DECISIONS, table(ROW_A, ROW_B));
  const moved = commit('docs: B on main');
  git('checkout', '--quiet', 'step');
  return moved;
}

/** Starts merging main into `step`; both sides added a table row, so git stops on a conflict to fix by hand. */
function mergeByHand(): void {
  expect(() => git('merge', '--quiet', '--no-ff', '--no-commit', 'main')).toThrow();
}

function openRepo(): void {
  const dir = mkdtempSync(join(tmpdir(), 'cousj-sharedlogs-'));
  dirs.push(dir);
  const empty = join(dir, '.gitconfig-empty');
  writeFileSync(empty, '');
  for (const name of Object.keys(process.env).filter(isGitVariable)) {
    Reflect.deleteProperty(process.env, name);
  }
  env = {
    ...process.env,
    GIT_CONFIG_GLOBAL: empty,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Maya Test',
    GIT_AUTHOR_EMAIL: 'maya@example.test',
    GIT_COMMITTER_NAME: 'Maya Test',
    GIT_COMMITTER_EMAIL: 'maya@example.test',
  };
  root = join(dir, 'repo');
  mkdirSync(root);
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'core.autocrlf', 'false');
  Object.assign(process.env, { GIT_CONFIG_GLOBAL: empty, GIT_CONFIG_NOSYSTEM: '1' });
}

beforeEach(() => {
  dirs = [];
  openRepo();
});

afterEach(() => {
  for (const name of Object.keys(process.env).filter(isGitVariable)) {
    Reflect.deleteProperty(process.env, name);
  }
  Object.assign(process.env, saved);
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe('checkSharedLogs: the shared logs only grow', { timeout: GIT_CASE_MS }, () => {
  it('checks the four shared logs', () => {
    expect(SHARED_LOGS).toEqual([DECISIONS, USAGE, CHANGES, STATUS]);
  });

  it('accepts a branch that adds rows, rewraps a list item and re-pads a table', () => {
    const base = mergedMain();
    write(
      DECISIONS,
      table('| Mon 14 Dec 2026     | A     | the first decision           |', ROW_C),
    );
    write(CHANGES, changes('- B01: the', '  rails.', '- B02: the gate.'));
    write(STATUS, status('B01', 'B02'));
    commit('docs: more rows');
    const result = checkSharedLogs(root, 'main', 'HEAD');
    expect(result.violations).toEqual([]);
    expect(result.base).toBe(base);
    expect(result.merges).toBe(0);
  });

  it('accepts a step that changes status, and an exact duplicate row removed', () => {
    mergedMain();
    write(DECISIONS, table(ROW_A, ROW_A));
    commit('docs: a duplicate crept in');
    write(DECISIONS, table(ROW_A));
    write(STATUS, 'version: 1\nsteps:\n  B01:\n    status: in-progress\n');
    commit('docs: the duplicate removed');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([]);
  });

  it('refuses a branch that drops or rewords a row of the base, in any of the four logs', () => {
    const base = mergedMain();
    write(DECISIONS, table('| Mon 14 Dec 2026 | A | another matter entirely |'));
    write(USAGE, usage());
    write(CHANGES, changes());
    write(STATUS, status());
    commit('docs: rows lost');
    const since = base.slice(0, 12);
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([
      `${DECISIONS}: drops a row the base holds (merge base ${since}): "|Mon 14 Dec 2026|A|the first decision|"`,
      `${USAGE}: drops a row the base holds (merge base ${since}): "|Mon 14 Dec 2026|B01|the rails|"`,
      `${CHANGES}: drops a row the base holds (merge base ${since}): "- B01: the rails."`,
      `${STATUS}: drops a row the base holds (merge base ${since}): "step B01"`,
    ]);
  });

  it('quotes a long dropped row by its first 159 characters', () => {
    const long = `| Tue 15 Dec 2026 | L | ${'word '.repeat(60)}|`;
    write(DECISIONS, table(ROW_A, long));
    commit('docs: a long row on main');
    git('checkout', '--quiet', '-b', 'step');
    write(DECISIONS, table(ROW_A));
    commit('docs: the long row lost');
    const [violation] = checkSharedLogs(root, 'main', 'HEAD').violations;
    expect(violation).toMatch(/: "\|Tue 15 Dec 2026\|L\|word word .{100,}…"$/);
  });

  it('accepts a base row reworded in place: a renumbered ADR keeps most of its words', () => {
    write(
      DECISIONS,
      table('| Mon 14 Dec 2026 | A | the first decision, recorded in ADR 0012 with its reasons |'),
    );
    commit('docs: a row with an ADR');
    git('checkout', '--quiet', '-b', 'step');
    write(
      DECISIONS,
      table('| Mon 14 Dec 2026 | A | the first decision, recorded in ADR 0014 with its reasons |'),
    );
    commit('docs: the ADR renumbered');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([]);
  });

  it("accepts a merge that keeps main's landed wording of the branch's stacked row", () => {
    const stacked =
      '| Tue 15 Dec 2026 | C | the branch decision, in ADR 0012, with its reasons and its tests |';
    const landed =
      '| Tue 15 Dec 2026 | C | the branch decision, in ADR 0014, with its reasons and its tests |';
    mergedMain();
    write(DECISIONS, table(ROW_A, stacked));
    commit('docs: C, stacked');
    git('checkout', '--quiet', 'main');
    write(DECISIONS, table(ROW_A, landed));
    commit('docs: C landed and renumbered');
    git('checkout', '--quiet', 'step');
    mergeByHand();
    write(DECISIONS, table(ROW_A, landed));
    git('add', '--all');
    git('commit', '--quiet', '--no-edit');
    const result = checkSharedLogs(root, 'main', 'HEAD');
    expect(result.violations).toEqual([]);
    expect(result.merges).toBe(1);
  });

  it('accepts a row a merge lost when a later commit puts it back', () => {
    mergedMain();
    write(DECISIONS, table(ROW_A, ROW_C));
    commit('docs: C');
    mainGainsRowB();
    mergeByHand();
    write(DECISIONS, table(ROW_A, ROW_B));
    git('add', '--all');
    git('commit', '--quiet', '--no-edit');
    write(DECISIONS, table(ROW_A, ROW_B, ROW_C));
    commit('docs: C put back');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([]);
  });

  it('refuses a deleted log', () => {
    mergedMain();
    git('rm', '--quiet', CHANGES);
    commit('docs: no changelog');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toHaveLength(1);
  });

  it('accepts a branch behind main: the rows main gained since are not its to keep yet', () => {
    mergedMain();
    write(DECISIONS, table(ROW_A, ROW_C));
    commit('docs: C');
    mainGainsRowB();
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([]);
  });

  it("refuses an update from main that drops main's new row (#255, restored by #258)", () => {
    mergedMain();
    write(DECISIONS, table(ROW_A, ROW_C));
    commit('docs: C');
    const moved = mainGainsRowB();
    git('merge', '--quiet', '--no-ff', '-s', 'ours', '-m', 'merge main, keeping ours', 'main');
    const merge = git('rev-parse', 'HEAD');
    const result = checkSharedLogs(root, 'main', 'HEAD');
    expect(result.merges).toBe(1);
    expect(result.violations).toEqual([
      `${DECISIONS}: drops a row the base holds (merge base ${moved.slice(0, 12)}): "|Tue 15 Dec 2026|B|a decision main gained|"`,
      `${DECISIONS}: the merge ${merge.slice(0, 12)} drops a row of its parent ${moved.slice(0, 12)}: "|Tue 15 Dec 2026|B|a decision main gained|"`,
    ]);
  });

  it("refuses an update from main that drops the branch's own row (#247)", () => {
    mergedMain();
    write(DECISIONS, table(ROW_A, ROW_C));
    const own = commit('docs: C');
    mainGainsRowB();
    mergeByHand();
    write(DECISIONS, table(ROW_A, ROW_B));
    git('add', '--all');
    git('commit', '--quiet', '--no-edit');
    const merge = git('rev-parse', 'HEAD');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([
      `${DECISIONS}: the merge ${merge.slice(0, 12)} drops a row of its parent ${own.slice(0, 12)}: "|Tue 15 Dec 2026|C|the branch decision|"`,
    ]);
  });

  it("accepts a clean update from main, then a commit that rewords the branch's own row", () => {
    mergedMain();
    write(DECISIONS, table(ROW_A, ROW_C));
    commit('docs: C');
    mainGainsRowB();
    mergeByHand();
    write(DECISIONS, table(ROW_A, ROW_B, ROW_C));
    git('add', '--all');
    git('commit', '--quiet', '--no-edit');
    write(DECISIONS, table(ROW_A, ROW_B, '| Tue 15 Dec 2026 | C | the branch decision, final |'));
    commit('docs: C reworded');
    const result = checkSharedLogs(root, 'main', 'HEAD');
    expect(result.violations).toEqual([]);
    expect(result.merges).toBe(1);
  });

  it('checks the working tree when no head is given, so an uncommitted drop counts', () => {
    mergedMain();
    write(DECISIONS, table());
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([]);
    expect(checkSharedLogs(root, 'main').violations).toHaveLength(1);
  });

  it('reports a status file that no longer parses', () => {
    mergedMain();
    write(STATUS, 'steps: [\n');
    commit('docs: broken yaml');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([
      expect.stringMatching(/^docs\/steps-status\.yaml: cannot read its rows at the head: /),
    ]);
  });

  it('throws when the base and the head share no history (a shallow or unrelated clone)', () => {
    mergedMain();
    git('checkout', '--quiet', '--orphan', 'other');
    commit('docs: unrelated');
    expect(() => checkSharedLogs(root, 'main', 'HEAD')).toThrow(
      'shared-logs: main and HEAD share no merge base',
    );
  });

  it('names an unreadable blob once, and skips one that only a commit on the way held', () => {
    mergedMain();
    write(STATUS, 'steps: [\n');
    commit('wip: broken yaml');
    write(STATUS, status('B01'));
    commit('docs: yaml fixed');
    mainGainsRowB();
    git('merge', '--quiet', '--no-ff', '-m', 'merge main', 'main');
    git('checkout', '--quiet', 'HEAD~1');
    git('checkout', '--quiet', '-b', 'second');
    write(STATUS, 'steps: [\n');
    commit('wip: broken again');
    git('merge', '--quiet', '--no-ff', '-m', 'merge main', 'main');
    // Round 2 (low): the head reads, so a broken step on the way is no finding.
    git('checkout', '--quiet', 'step');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([]);
    // The head does not read: one line, not one per merge and parent.
    git('checkout', '--quiet', 'second');
    expect(checkSharedLogs(root, 'main', 'HEAD').violations).toEqual([
      expect.stringMatching(/^docs\/steps-status\.yaml: cannot read its rows at the head: /),
    ]);
  });

  it('throws when the base cannot be read', () => {
    mergedMain();
    expect(() => checkSharedLogs(root, 'refs/remotes/origin/main', 'HEAD')).toThrow(
      'shared-logs: cannot read the base refs/remotes/origin/main',
    );
  });
});

describe('report', () => {
  it('says ok with the base, or lists each dropped row with the fix', () => {
    const base = 'f'.repeat(40);
    expect(report({ base, merges: 2, violations: [] })).toBe(
      'shared-logs: ok, no row of decisions-log, AI-USAGE, CHANGELOG or steps-status dropped since ffffffffffff (2 merges checked)',
    );
    const text = report({ base, merges: 0, violations: ['x: drops a row'] });
    expect(text).toContain('shared-logs: refused');
    expect(text).toContain('  - x: drops a row');
  });
});
