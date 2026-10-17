import { describe, expect, it } from 'vitest';
import { checkCommitMessage } from './commit-msg.ts';

const ok = (header: string, footer = 'Step: B01a') => `${header}\n\n${footer}\n`;

describe('checkCommitMessage (design 09 §2.8)', () => {
  it('accepts a valid Conventional Commit with the Step footer', () => {
    expect(checkCommitMessage(ok('build(ci): add the workspace and its configs'))).toEqual([]);
    expect(checkCommitMessage(ok('test(db): add failing tests for publish', 'Step: B28'))).toEqual(
      [],
    );
    expect(checkCommitMessage(ok('fix(auth): refuse a guest identity', 'Step: B54.2'))).toEqual([]);
    expect(checkCommitMessage(ok('docs(docs): record the Apple answer', 'Step: AT-2'))).toEqual([]);
  });

  it('accepts a breaking-change marker', () => {
    expect(checkCommitMessage(ok('feat(rpc)!: rename the publish result'))).toEqual([]);
  });

  it('ignores comment lines that git strips', () => {
    expect(
      checkCommitMessage('# a comment\nbuild(ci): add hooks\n\nStep: B01a\n# trailing comment\n'),
    ).toEqual([]);
  });

  it('refuses a header without a type and scope', () => {
    expect(checkCommitMessage(ok('added some stuff'))).not.toEqual([]);
  });

  it('refuses an unknown type', () => {
    expect(checkCommitMessage(ok('feature(db): add trips'))).not.toEqual([]);
  });

  it('refuses an unknown scope', () => {
    expect(checkCommitMessage(ok('feat(website): add a page'))).not.toEqual([]);
  });

  it('refuses a missing scope', () => {
    expect(checkCommitMessage(ok('feat: add trips'))).not.toEqual([]);
  });

  it('accepts a header of exactly 72 characters', () => {
    const header = `docs(docs): ${'x'.repeat(60)}`;
    expect(header.length).toBe(72);
    expect(checkCommitMessage(ok(header))).toEqual([]);
  });

  it('refuses a header longer than 72 characters', () => {
    const long = `docs(docs): ${'x'.repeat(61)}`;
    expect(long.length).toBe(73);
    expect(checkCommitMessage(ok(long))).not.toEqual([]);
  });

  it('refuses a missing Step footer', () => {
    expect(checkCommitMessage('build(ci): add hooks\n')).not.toEqual([]);
  });

  it('refuses a malformed Step id', () => {
    expect(checkCommitMessage(ok('build(ci): add hooks', 'Step: step one'))).not.toEqual([]);
  });

  it('refuses an empty message', () => {
    expect(checkCommitMessage('\n# only a comment\n')).not.toEqual([]);
  });
});
