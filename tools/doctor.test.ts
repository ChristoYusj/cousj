import { describe, expect, it } from 'vitest';
import { toolVersion } from './ci/fetch-tool.ts';
import { checks } from './doctor.ts';

describe('the doctor (design 01 §5.2.1, 09 §2.3)', () => {
  // B03a adds Docker and the Supabase CLI, as the B01a stub announced (01 §5.2.5).
  it('runs its eight checks and reports a detail for each', () => {
    const results = checks();
    expect(results.map((check) => check.name)).toEqual([
      'Node 24.12 or newer 24.x',
      expect.stringMatching(/^pnpm \d+\.\d+\.\d+$/),
      'repo at C:/dev/cousj',
      'hooks enabled',
      `gitleaks ${toolVersion('gitleaks')}`,
      '.wslconfig present',
      'Docker engine running',
      expect.stringMatching(/^Supabase CLI \d+\.\d+\.\d+$/),
    ]);
    for (const check of results) expect(check.detail).not.toBe('');
    expect(results[0]?.ok).toBe(true);
    // Eight external commands; pnpm exec alone takes seconds on Windows. Alone the test takes about
    // 6 s; inside a full `pnpm verify`, with the local stack's containers busy, the Docker and pnpm
    // commands took over 30 s twice on Tue 10 Nov 2026. The limit is this test's own; no assertion changes.
  }, 120_000);
});
