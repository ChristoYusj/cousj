import { describe, expect, it } from 'vitest';
import { checkPrTitle, titleFromEvent } from './pr-title.ts';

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
