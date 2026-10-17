import { describe, expect, it } from 'vitest';
import { checkStagedFormat } from './staged-format.ts';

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

  it('skips files Prettier ignores or cannot parse', async () => {
    expect(
      await checkStagedFormat([
        { path: 'pnpm-lock.yaml', text: 'not:   formatted\n' },
        { path: '.githooks/pre-push', text: 'echo  "x"\n' },
      ]),
    ).toEqual([]);
  });
});
