import { describe, expect, it } from 'vitest';
import { checkConfigClean, checkStagedFormat } from './staged-format.ts';

describe('checkConfigClean (the formatter rules must be the staged ones)', () => {
  it('refuses unstaged changes to a file that decides formatting', () => {
    expect(checkConfigClean(['.prettierignore', 'tools/x.ts'])).toEqual(['.prettierignore']);
    expect(checkConfigClean(['packages/config/prettier.config.js'])).toHaveLength(1);
  });

  it('accepts unstaged changes elsewhere', () => {
    expect(checkConfigClean(['tools/x.ts', 'README.md'])).toEqual([]);
  });
});

describe('checkStagedFormat (pre-commit, design 09 §2.7)', () => {
  it('accepts staged content that Prettier already formatted', async () => {
    expect(
      await checkStagedFormat([{ path: 'tools/x.ts', text: "export const a = 'b';\n" }]),
    ).toEqual([]);
  });

  it('flags staged content that Prettier would change, whatever the working tree holds', async () => {
    expect(
      await checkStagedFormat([{ path: 'tools/x.ts', text: 'export const a = "b"\n' }]),
    ).toEqual(['tools/x.ts']);
  });

  it('reads a file lazily, only when Prettier will check it', async () => {
    let reads = 0;
    const read = (): string => {
      reads += 1;
      return 'export const a = "b"\n';
    };
    expect(await checkStagedFormat([{ path: 'tools/x.ts', read }])).toEqual(['tools/x.ts']);
    expect(reads).toBe(1);
  });

  it('never reads the content of a file it will skip (a large binary must not be loaded)', async () => {
    const unreadable = (): string => {
      throw new Error('read');
    };
    expect(
      await checkStagedFormat([
        { path: 'tiles/lebanon.pmtiles', read: unreadable },
        { path: 'pnpm-lock.yaml', read: unreadable },
      ]),
    ).toEqual([]);
  });

  it('skips what .gitignore ignores, as `prettier --check .` does', async () => {
    const unreadable = (): string => {
      throw new Error('read');
    };
    expect(await checkStagedFormat([{ path: 'records/probe.json', read: unreadable }])).toEqual([]);
  });

  it('skips files Prettier ignores or cannot parse', async () => {
    expect(
      await checkStagedFormat([
        { path: 'pnpm-lock.yaml', text: 'not:   formatted\n' },
        { path: '.githooks/pre-push', text: 'echo  "x"\n' },
      ]),
    ).toEqual([]);
  });
});
