// Note files instead of hand-edited shared logs (CLAUDE.md, Checks and paperwork): a pull request writes its own
// docs/notes/<name>.md, `pnpm docs:fold` appends the landed notes to the logs, and docs:check refuses a log row or a
// status change written by hand. The git cases run on a real temporary repository: a `main`, then a branch.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import {
  adopt,
  applyStatus,
  checkNotes,
  foldAll,
  foldLog,
  noteOrder,
  parseNote,
  readNotes,
  statusWithNotes,
} from './notes.ts';

const DECISIONS = 'docs/decisions-log.md';
const USAGE = 'docs/AI-USAGE.md';
const CHANGES = 'CHANGELOG.md';
const STATUS = 'docs/steps-status.yaml';
const GIT_CASE_MS = 30_000;

const changes = (...added: string[]): string =>
  [
    '# Changelog',
    '',
    '## [Unreleased]',
    '',
    '### Added',
    '',
    '- B01: the rails.',
    ...added,
    '',
    '### Fixed',
    '',
    '- B01: a fix.',
    '',
    '## [0.1.0]',
    '',
    '### Added',
    '',
    '- An old line.',
    '',
  ].join('\n');
const usage = (...rows: string[]): string =>
  [
    '# AI use',
    '',
    'How AI is used:',
    '',
    '- Claude writes the code.',
    '',
    '## Sessions',
    '',
    '| Date | Step | What |',
    '| --- | --- | --- |',
    '| Mon 14 Dec 2026 | B01 | the rails |',
    ...rows,
    '',
    '## Prompt log',
    '',
    'TODO(docs): none yet.',
    '',
  ].join('\n');
const decisions = (rows: string[] = [], at: string[] = []): string =>
  [
    '# Decisions log',
    '',
    '| Date | Id | Decision |',
    '| --- | --- | --- |',
    '| Mon 14 Dec 2026 | A | the first decision |',
    ...rows,
    '',
    '## Answer-triggered steps',
    '',
    '- AT-1 fired Wed 7 Oct 2026.',
    ...at,
    '',
    'TODO(docs): the others.',
    '',
  ].join('\n');
const STATUS_TEXT = [
  '# The status of each step.',
  'version: 1',
  'split:',
  '  B01:',
  '    - id: B01a',
  "      title: 'The rails'",
  'steps:',
  '  B01:',
  '    status: in-progress # kept',
  '  B01a:',
  '    status: done',
  '',
].join('\n');

const NOTE = [
  '# b30-home',
  '',
  'Home, for B30.',
  '',
  '## CHANGELOG',
  '',
  '### Added',
  '',
  "- B30: Home's read,",
  '  with the next trip.',
  '',
  '## AI-USAGE',
  '',
  '| Date | Step | What |',
  '| --- | --- | --- |',
  "| Wed 16 Dec 2026 | B30 | Home's read |",
  '',
  '## decisions-log',
  '',
  '| Date            | Id  | Decision   |',
  '| --------------- | --- | ---------- |',
  '| Wed 16 Dec 2026 | B30 | a decision |',
  '',
  '### Answer-triggered steps',
  '',
  '- AT-2 not fired.',
  '',
  '## steps-status',
  '',
  '```yaml',
  'steps:',
  '  B01:',
  '    status: done',
  "    notes: 'both parts landed'",
  'split:',
  '  B01:',
  '    - id: B01b',
  "      title: 'The docs'",
  '```',
  '',
].join('\n');

describe('parseNote: a note file', () => {
  it('reads its rows for each log, the CHANGELOG ones under their kind of change, and its status fragment', () => {
    const { note, errors } = parseNote('b30-home', NOTE);
    expect(errors).toEqual([]);
    expect(note.entries.map((entry) => [entry.path, entry.h2, entry.h3, entry.key])).toEqual([
      [CHANGES, '[Unreleased]', 'Added', "- B30: Home's read, with the next trip."],
      [USAGE, 'Sessions', null, "|Wed 16 Dec 2026|B30|Home's read|"],
      [DECISIONS, null, null, '|Wed 16 Dec 2026|B30|a decision|'],
      [DECISIONS, 'Answer-triggered steps', null, '- AT-2 not fired.'],
    ]);
    expect(note.status).toEqual({
      steps: { B01: { status: 'done', notes: 'both parts landed' } },
      split: { B01: [{ id: 'B01b', title: 'The docs' }] },
    });
  });

  it('refuses text, an unknown log or kind of change, a second fragment and a bad fragment', () => {
    const bad = [
      '## CHANGELOG',
      '',
      'Some text under a log.',
      '',
      '### Improved',
      '',
      '- B30: a line.',
      '',
      '## README',
      '',
      '- B30: a line.',
      '',
      '## AI-USAGE',
      '',
      '- B30: an item where a table row goes.',
      '',
      '## steps-status',
      '',
      '```yaml',
      'steps:',
      '  B30:',
      '    status: done',
      '    owner: me',
      'other: 1',
      '```',
      '',
      '```yaml',
      'steps: {}',
      '```',
      '',
    ].join('\n');
    expect(parseNote('bad', bad).errors).toEqual([
      'docs/notes/bad.md: line 3: only rows go under a log (a table row or a list item)',
      'docs/notes/bad.md: line 7: "Improved" is not a kind of change (Added, Changed, Deprecated, Removed, Fixed, Security)',
      'docs/notes/bad.md: line 11: "README" is not a log (CHANGELOG, AI-USAGE, decisions-log, steps-status)',
      'docs/notes/bad.md: line 15: AI-USAGE takes table rows here, not list items',
      'docs/notes/bad.md: steps-status: B30 has an unknown field "owner" (status, pr, notes)',
      'docs/notes/bad.md: steps-status: only steps and split go in the fragment, not "other"',
      'docs/notes/bad.md: line 28: one yaml fragment per note',
    ]);
    expect(parseNote('empty', '# empty\n').errors).toEqual([
      'docs/notes/empty.md: holds no row and no status change',
    ]);
    expect(parseNote('yaml', '## steps-status\n\n```yaml\nsteps: [\n```\n').errors[0]).toMatch(
      /^docs\/notes\/yaml\.md: steps-status: /,
    );
  });
});

describe('foldLog: the rows appended to a log', () => {
  it('appends each row after the last row of its place, keeping its wrapped lines', () => {
    const { note } = parseNote('b30-home', NOTE);
    expect(foldLog(CHANGES, changes(), [note])).toBe(
      changes("- B30: Home's read,", '  with the next trip.'),
    );
    expect(foldLog(USAGE, usage(), [note])).toBe(usage("| Wed 16 Dec 2026 | B30 | Home's read |"));
    expect(foldLog(DECISIONS, decisions(), [note])).toBe(
      decisions(['| Wed 16 Dec 2026 | B30 | a decision |'], ['- AT-2 not fired.']),
    );
  });

  it('starts a kind of change that [Unreleased] does not have yet, at its end', () => {
    const security = parseNote('sec', '## CHANGELOG\n\n### Security\n\n- B47: a fix.\n').note;
    expect(foldLog(CHANGES, changes(), [security])).toContain(
      '- B01: a fix.\n\n### Security\n\n- B47: a fix.\n\n## [0.1.0]',
    );
  });

  it('refuses a table row with another number of cells than the table', () => {
    const wide = parseNote('wide', '## AI-USAGE\n\n| Wed 16 Dec 2026 | B30 | a | b |\n').note;
    expect(() => foldLog(USAGE, usage(), [wide])).toThrow(
      'docs/notes/wide.md: a row of docs/AI-USAGE.md has 4 cells, its table 3',
    );
    expect(() => foldLog(USAGE, '# AI use\n', [wide])).toThrow(
      'docs/notes/wide.md: docs/AI-USAGE.md has no table under "Sessions" to append to',
    );
  });
});

describe('applyStatus: the status fragments applied to steps-status.yaml', () => {
  it('sets the fields and adds the parts, keeping the comments and the other entries', () => {
    const { note } = parseNote('b30-home', NOTE);
    const text = applyStatus(STATUS_TEXT, [note.status]);
    expect(text).toContain('# The status of each step.');
    expect(text).toContain('# kept');
    expect(parse(text)).toEqual({
      version: 1,
      split: {
        B01: [
          { id: 'B01a', title: 'The rails' },
          { id: 'B01b', title: 'The docs' },
        ],
      },
      steps: {
        B01: { status: 'done', notes: 'both parts landed' },
        B01a: { status: 'done' },
      },
    });
    const fresh = applyStatus(STATUS_TEXT, [
      {
        steps: { B02: { status: 'in-progress' } },
        split: { B02: [{ id: 'B02a', title: 'Gate' }] },
      },
    ]);
    expect(parse(fresh).steps.B02).toEqual({ status: 'in-progress' });
    expect(parse(fresh).split.B02).toEqual([{ id: 'B02a', title: 'Gate' }]);
  });
});

let root = '';
let env: NodeJS.ProcessEnv = {};
let dirs: string[] = [];

const git = (...args: string[]): string =>
  execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim();
function write(path: string, text: string): void {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
}
const read = (path: string): string => readFileSync(join(root, path), 'utf8');
function commit(message: string): string {
  git('add', '--all');
  git('commit', '--quiet', '--allow-empty', '-m', message);
  return git('rev-parse', 'HEAD');
}

/** `main` with the four logs (and a landed note when `landed`), then the branch `step` cut from it. */
function mainWithLogs(landed = false): void {
  write(DECISIONS, decisions());
  write(USAGE, usage());
  write(CHANGES, changes());
  write(STATUS, STATUS_TEXT);
  write('docs/notes/README.md', '# Notes\n\nThe format.\n');
  if (landed) write('docs/notes/b30-home.md', NOTE);
  commit('docs: the logs');
  git('checkout', '--quiet', '-b', 'step');
}

beforeEach(() => {
  const dir = mkdtempSync(join(tmpdir(), 'cousj-notes-'));
  dirs = [dir];
  const empty = join(dir, '.gitconfig-empty');
  writeFileSync(empty, '');
  env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^GIT_/i.test(name)),
  ) as NodeJS.ProcessEnv;
  Object.assign(env, {
    GIT_CONFIG_GLOBAL: empty,
    GIT_CONFIG_NOSYSTEM: '1',
    GIT_AUTHOR_NAME: 'Maya Test',
    GIT_AUTHOR_EMAIL: 'maya@example.test',
    GIT_COMMITTER_NAME: 'Maya Test',
    GIT_COMMITTER_EMAIL: 'maya@example.test',
  });
  root = join(dir, 'repo');
  mkdirSync(root);
  git('init', '--quiet', '--initial-branch=main');
  git('config', 'core.autocrlf', 'false');
});

afterEach(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

describe('checkNotes: no shared log written by hand', { timeout: GIT_CASE_MS }, () => {
  it('accepts a pull request that writes its own note and leaves the logs alone', () => {
    mainWithLogs();
    write('docs/notes/b30-home.md', NOTE);
    commit('feat: B30 with its note');
    expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([]);
    expect(checkNotes(root, 'main', undefined, env)).toEqual([]);
  });

  it('refuses a row added by hand to any of the three logs, and a status changed by hand', () => {
    mainWithLogs();
    write(CHANGES, changes('- B30: by hand.'));
    write(USAGE, usage('| Wed 16 Dec 2026 | B30 | by hand |'));
    write(DECISIONS, decisions([], ['- AT-2 by hand.']));
    write(STATUS, STATUS_TEXT.replace('in-progress # kept', 'done # kept'));
    commit('docs: by hand');
    expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([
      'docs/decisions-log.md: a row written by hand (write it in a note under docs/notes/): "- AT-2 by hand."',
      'docs/AI-USAGE.md: a row written by hand (write it in a note under docs/notes/): "|Wed 16 Dec 2026|B30|by hand|"',
      'CHANGELOG.md: a row written by hand (write it in a note under docs/notes/): "- B30: by hand."',
      'docs/steps-status.yaml: changed by hand (put the change in the steps-status fragment of a note); only `pnpm docs:fold` writes it',
    ]);
  });

  it('accepts prose edits, a re-padded table and a base row reworded in place', () => {
    mainWithLogs();
    write(
      USAGE,
      usage()
        .replace('How AI is used:', 'How AI is used, in short:')
        .replace(
          '| Mon 14 Dec 2026 | B01 | the rails |',
          '| Mon 14 Dec 2026 | B01   | the rails     |',
        ),
    );
    write(
      DECISIONS,
      decisions().replace('| A | the first decision |', '| A | the first decision, ADR 0014 |'),
    );
    write(STATUS, `# A new comment.\n${STATUS_TEXT}`);
    commit('docs: prose');
    expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([]);
  });

  it('accepts a fold: the landed notes deleted and their rows and status in the logs', async () => {
    mainWithLogs(true);
    const written = await foldAll(root, env);
    expect(written).toEqual([DECISIONS, USAGE, CHANGES, STATUS, 'docs/notes/b30-home.md']);
    expect(existsSync(join(root, 'docs/notes/b30-home.md'))).toBe(false);
    expect(existsSync(join(root, 'docs/notes/README.md'))).toBe(true);
    expect(read(USAGE)).toContain("| Wed 16 Dec 2026 | B30  | Home's read |");
    expect(parse(read(STATUS)).steps.B01).toEqual({ status: 'done', notes: 'both parts landed' });
    commit('docs(notes): fold the notes');
    expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([]);
  });

  it('refuses a landed note deleted or edited without its fold, and a fold that loses a row', () => {
    mainWithLogs(true);
    rmSync(join(root, 'docs/notes/b30-home.md'));
    commit('docs: the note deleted');
    const lost = checkNotes(root, 'main', 'HEAD', env);
    expect(lost).toContain(
      'docs/AI-USAGE.md: loses a row of the folded note docs/notes/b30-home.md: "|Wed 16 Dec 2026|B30|Home\'s read|"',
    );
    expect(lost).toContain(
      'docs/steps-status.yaml: changed by hand (put the change in the steps-status fragment of a note); only `pnpm docs:fold` writes it',
    );
    expect(lost).toHaveLength(5);
    write('docs/notes/b30-home.md', NOTE.replace('a decision', 'another decision'));
    commit('docs: the note edited');
    expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([
      'docs/notes/b30-home.md: a landed note is never edited (write a new note); only `pnpm docs:fold` deletes it',
    ]);
  });

  it('refuses a bad note, an odd file under docs/notes and two notes that disagree on a status', () => {
    mainWithLogs();
    write('docs/notes/b30-home.md', NOTE);
    write('docs/notes/B30_Other.md', '## CHANGELOG\n\n### Added\n\n- x.\n');
    write('docs/notes/nested/a.md', '- x.\n');
    write('docs/notes/b30-later.md', NOTE.replace('status: done', 'status: blocked'));
    write('docs/notes/wide.md', '## AI-USAGE\n\n| Wed 16 Dec 2026 | B30 | a | b |\n');
    commit('docs: odd notes');
    expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([
      'docs/notes/B30_Other.md: a note is named in kebab-case: docs/notes/<name>.md',
      'docs/notes/nested: only note files go under docs/notes/',
      'docs/notes/b30-later.md: steps-status: B01 status "blocked", but docs/notes/b30-home.md says "done"',
      'docs/notes/b30-later.md: steps-status: the part B01b is already a part (docs/notes/b30-home.md)',
      'docs/notes/wide.md: a row of docs/AI-USAGE.md has 4 cells, its table 3',
    ]);
  });

  it('fails closed on a base it cannot read', () => {
    mainWithLogs();
    expect(() => checkNotes(root, 'refs/remotes/origin/main', 'HEAD', env)).toThrow(
      'notes: cannot read the base refs/remotes/origin/main',
    );
  });
});

describe('the notes in the working tree', { timeout: GIT_CASE_MS }, () => {
  it('reads them in landing order, then by name, and folds the status they set', () => {
    mainWithLogs();
    write('docs/notes/zz-first.md', NOTE.replace('B01b', 'B01c'));
    commit('first');
    write('docs/notes/aa-second.md', NOTE.replace('B01b', 'B01d'));
    commit('second');
    write('docs/notes/mm-open.md', NOTE.replace('B01b', 'B01e'));
    write('docs/notes/bb-open.md', NOTE.replace('B01b', 'B01f'));
    write('docs/notes/broken.md', '## README\n');
    expect(noteOrder(root, ['aa-second', 'bb-open', 'mm-open', 'zz-first'], env)).toEqual([
      'zz-first',
      'aa-second',
      'bb-open',
      'mm-open',
    ]);
    expect(readNotes(root).map((note) => note.name)).toEqual([
      'aa-second',
      'bb-open',
      'mm-open',
      'zz-first',
    ]);
    const parts = statusWithNotes(root).split?.['B01'] as { id: string }[];
    expect(parts.map((part) => part.id)).toEqual(['B01a', 'B01d', 'B01f', 'B01e', 'B01c']);
  });

  it('refuses to fold a note that does not parse, and writes nothing', async () => {
    mainWithLogs();
    write('docs/notes/broken.md', '## README\n');
    await expect(foldAll(root, env)).rejects.toThrow('"README" is not a log');
    expect(read(USAGE)).toBe(usage());
  });
});

describe(
  'adopt: a branch with hand-written rows turned into a note',
  { timeout: GIT_CASE_MS },
  () => {
    it('moves the rows and the status change into one note and puts the logs back as the base has them', async () => {
      mainWithLogs();
      write(CHANGES, changes("- B30: Home's read,", '  with the next trip.'));
      write(USAGE, usage("| Wed 16 Dec 2026 | B30 | Home's read |"));
      write(
        DECISIONS,
        decisions(['| Wed 16 Dec 2026 | B30 | a decision |'], ['- AT-2 not fired.']),
      );
      write(
        STATUS,
        STATUS_TEXT.replace('in-progress # kept', 'done').replace(
          "title: 'The rails'",
          "title: 'The rails'\n    - id: B01b\n      title: 'The docs'",
        ),
      );
      commit('docs: by hand, before notes');
      const result = await adopt(root, 'main', 'b30-home', env);
      expect(result).toEqual({ path: 'docs/notes/b30-home.md', rows: 4, status: true });
      expect(read(CHANGES)).toBe(changes());
      expect(read(STATUS)).toBe(STATUS_TEXT);
      const { note, errors } = parseNote('b30-home', read('docs/notes/b30-home.md'));
      expect(errors).toEqual([]);
      expect(note.entries.map((entry) => entry.key)).toEqual([
        '|Wed 16 Dec 2026|B30|a decision|',
        '- AT-2 not fired.',
        "|Wed 16 Dec 2026|B30|Home's read|",
        "- B30: Home's read, with the next trip.",
      ]);
      expect(note.status).toEqual({
        steps: { B01: { status: 'done' } },
        split: { B01: [{ id: 'B01b', title: 'The docs' }] },
      });
      commit('docs: the note');
      expect(checkNotes(root, 'main', 'HEAD', env)).toEqual([]);
    });

    it('refuses a row it cannot place, and an existing note of that name', async () => {
      mainWithLogs();
      write(USAGE, `${usage()}\n- An item under the prompt log.\n`);
      commit('docs: odd');
      await expect(adopt(root, 'main', 'odd', env)).rejects.toThrow(
        'docs/AI-USAGE.md: cannot place the row "- An item under the prompt log." in a note; move it by hand',
      );
      write('docs/notes/odd.md', NOTE);
      await expect(adopt(root, 'main', 'odd', env)).rejects.toThrow(
        'docs/notes/odd.md already exists',
      );
    });
  },
);
