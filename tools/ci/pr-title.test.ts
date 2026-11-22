import { describe, expect, it } from 'vitest';
import {
  assumedPrNumber,
  checkCommits,
  checkLocalTitle,
  checkLocal,
  checkPrTitle,
  findBase,
  localNotes,
  parseArgs,
  parseLog,
  titleFromEvent,
} from './pr-title.ts';

describe('checkPrTitle (design 09 §2.8: the PR title is the squash subject)', () => {
  it('accepts a valid Conventional Commit header', () => {
    expect(checkPrTitle('build(ci): add the CI skeleton and the security floor')).toEqual([]);
    expect(checkPrTitle('feat(rpc)!: rename the publish result')).toEqual([]);
    expect(checkPrTitle('build(deps): bump yaml from 2.9.1 to 2.9.2')).toEqual([]);
  });

  it('refuses a title without a type and scope, or with an unknown one', () => {
    expect(checkPrTitle('Add CI')).toEqual([
      'the title must read "type(scope): subject", got "Add CI"',
    ]);
    expect(checkPrTitle('feature(ci): add CI')).toEqual([
      'unknown type "feature" (use: feat, fix, test, docs, refactor, perf, build, ci, chore, revert)',
    ]);
    expect(checkPrTitle('build(github): add CI')).toHaveLength(1);
  });

  it("counts GitHub's ' (#N)' suffix, since the squash subject carries it (Codex, B02a)", () => {
    const title = `ci(ci): ${'x'.repeat(64)}`;
    expect(title).toHaveLength(72);
    expect(checkPrTitle(title, 123)).toEqual([
      'the squash subject "<title> (#123)" is 79 characters; the limit is 72',
    ]);
    expect(checkPrTitle('build(ci): add the CI merge gate', 123)).toEqual([]);
  });

  it('refuses a title over 72 characters', () => {
    const title = `build(ci): ${'x'.repeat(62)}`;
    expect(title).toHaveLength(73);
    expect(checkPrTitle(title)).toEqual(['the title is 73 characters; the limit is 72']);
  });

  it('needs no Step footer: the footer belongs to the commits', () => {
    expect(checkPrTitle('docs(docs): record the Apple answer')).toEqual([]);
  });
});

describe('titleFromEvent', () => {
  it("reads the pull request's title from the GitHub event payload", () => {
    expect(titleFromEvent('{"pull_request":{"title":"ci(ci): add zizmor"}}')).toBe(
      'ci(ci): add zizmor',
    );
  });

  it('returns undefined for an event that is not a pull request', () => {
    expect(titleFromEvent('{"schedule":"0 0 * * *"}')).toBeUndefined();
    expect(titleFromEvent('{"pull_request":{"title":7}}')).toBeUndefined();
  });
});

// B02a local-ci: the title rule runs in pnpm verify, before gh pr create, when the PR number is not known yet
// (#94 went red on its 72-character limit only once " (#94)" was added).
describe('the local title check (B02a local-ci)', () => {
  it('takes the title from the argument first, then PR_TITLE, and the number from PR_NUMBER', () => {
    expect(parseArgs(['--local', 'ci(ci): run the scanners'], { PR_TITLE: 'other' })).toEqual({
      local: true,
      title: 'ci(ci): run the scanners',
      prNumber: undefined,
    });
    expect(parseArgs(['--local'], { PR_TITLE: 'ci(ci): x', PR_NUMBER: '98' })).toEqual({
      local: true,
      title: 'ci(ci): x',
      prNumber: 98,
    });
    expect(parseArgs([], { PR_TITLE: 'ci(ci): x', PR_NUMBER: 'abc' })).toEqual({
      local: false,
      title: 'ci(ci): x',
      prNumber: undefined,
    });
    expect(parseArgs(['--local'], { PR_TITLE: '' })).toEqual({
      local: true,
      title: undefined,
      prNumber: undefined,
    });
  });

  it("assumes the widest PR number main's history suggests, at least three digits", () => {
    expect(assumedPrNumber([])).toBe(999);
    expect(
      assumedPrNumber([
        'feat(push): B13b, the dispatch functions and the fake Expo server (#97)',
        'build(ci): add the CI skeleton (#5)',
        'docs(docs): a subject without a number',
      ]),
    ).toBe(999);
    expect(assumedPrNumber(['fix(db): a fix (#1234)'])).toBe(9999);
  });

  it('counts the assumed " (#999)" when no number is given, and the real one when it is', () => {
    const subjects = ['feat(realtime): B12, private topics (#94)'];
    const long = `ci(ci): ${'x'.repeat(58)}`;
    expect(long).toHaveLength(66);
    expect(checkLocalTitle(long, subjects)).toEqual([
      'the squash subject "<title> (#999)" is 73 characters; the limit is 72',
    ]);
    expect(checkLocalTitle(long, subjects, 98)).toEqual([]);
    expect(checkLocalTitle(long.slice(0, 65), subjects)).toEqual([]);
    expect(checkLocalTitle('Add CI', subjects)).toEqual([
      'the title must read "type(scope): subject", got "Add CI"',
    ]);
  });

  it('reads git log records: the full SHA, then the whole message', () => {
    const sha1 = 'a'.repeat(40);
    const sha2 = 'b'.repeat(40);
    const text = `${sha1}\x1ftest(ci): add the tests\n\nStep: B02a\n\x1e\n${sha2}\x1fwip\n\x1e\n`;
    expect(parseLog(text)).toEqual([
      { sha: sha1, message: 'test(ci): add the tests\n\nStep: B02a\n' },
      { sha: sha2, message: 'wip\n' },
    ]);
    expect(parseLog('')).toEqual([]);
  });

  it("checks every commit of the branch with the commit-msg hook's rules", () => {
    const good = { sha: 'a'.repeat(40), message: 'test(ci): add the tests\n\nStep: B02a\n' };
    const bad = { sha: '0123456789abcdef'.repeat(2) + '01234567', message: 'wip\n' };
    expect(checkCommits([good])).toEqual([]);
    expect(checkCommits([good, bad])).toEqual([
      'commit 01234567: the header must read "type(scope): subject", got "wip"',
      'commit 01234567: the footer "Step: <id>" is missing or malformed (for example "Step: B01a")',
    ]);
  });
});

// B02a local-ci, round 1 of the review (/code-review high and the independent review).
describe('the local title check, round 1 review (B02a local-ci)', () => {
  it('keeps an empty PR_TITLE in CI, so it is refused there, and treats it as missing only with --local', () => {
    expect(parseArgs([], { PR_TITLE: '' })).toEqual({
      local: false,
      title: '',
      prNumber: undefined,
    });
    expect(checkPrTitle('')).toEqual(['the title must read "type(scope): subject", got ""']);
  });

  it('looks up the next base only when the one before it is missing', () => {
    const asked: string[] = [];
    const lookup = (ref: string): string | undefined => {
      asked.push(ref);
      return ref === 'origin/main' ? 'abc123' : undefined;
    };
    expect(findBase(['origin/main', 'main'], lookup)).toBe('abc123');
    expect(asked).toEqual(['origin/main']);
    expect(findBase(['origin/main', 'main'], () => undefined)).toBeUndefined();
  });

  it('refuses on the title only; a commit that breaks the hook rules is a warning (CI has no commit check)', () => {
    const subjects = ['feat(push): B13b, the dispatch functions and the fake Expo server (#97)'];
    const dependabot = {
      sha: 'c'.repeat(40),
      message: 'build(deps): bump eslint from 9.1.0 to 9.2.0\n\nSigned-off-by: dependabot[bot]\n',
    };
    expect(
      checkLocal('build(deps): bump eslint from 9.1.0 to 9.2.0', subjects, [dependabot]),
    ).toEqual({
      refused: [],
      warnings: [
        'commit cccccccc: the footer "Step: <id>" is missing or malformed (for example "Step: B01a")',
      ],
    });
    expect(checkLocal('Add CI', subjects, [])).toEqual({
      refused: ['the title must read "type(scope): subject", got "Add CI"'],
      warnings: [],
    });
  });

  it('says where the title and the number came from, so a PR_TITLE or PR_NUMBER left in the shell shows', () => {
    expect(localNotes(['--local', 'ci(ci): x'], {}, 999)).toEqual([
      'pr-title: no PR number yet, so the squash subject counts " (#999)" (PR_NUMBER gives the real one)',
    ]);
    expect(localNotes(['--local'], { PR_TITLE: 'ci(ci): x', PR_NUMBER: '98' }, 999)).toEqual([
      "pr-title: the title comes from PR_TITLE (unset it if it is not this pull request's title)",
      'pr-title: the squash subject counts " (#98)", from PR_NUMBER (unset it if it is not this pull request\'s number)',
    ]);
  });
});
