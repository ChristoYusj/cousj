// pnpm functions:test's launcher (B13b): the pinned Deno, every entry point checked, lint, then the tests
// with sockets on 127.0.0.1 only.
import { describe, expect, it } from 'vitest';
import { denoBinary, steps, versionMatches } from './functions-test.ts';

describe('functions:test (design 09 §2, §2.5)', () => {
  it('uses fetch-tool’s local Deno when it exists, else the one on the PATH', () => {
    expect(denoBinary('win32', () => true)).toMatch(
      /node_modules[\\/]\.cache[\\/]tools[\\/]bin[\\/]deno\.exe$/,
    );
    expect(denoBinary('linux', () => true)).toMatch(/bin[\\/]deno$/);
    expect(denoBinary('linux', () => false)).toBe('deno');
  });

  it('accepts only the pinned version', () => {
    expect(versionMatches('deno 2.1.4 (stable, release, x86_64-pc-windows-msvc)\n', '2.1.4')).toBe(
      true,
    );
    expect(versionMatches('deno 2.1.40 (stable)\n', '2.1.4')).toBe(false);
    expect(versionMatches('deno 2.2.0 (stable)\n', '2.1.4')).toBe(false);
  });

  it('checks each function’s index.ts (not _shared), lints, then tests with 127.0.0.1 only', () => {
    const plan = steps([
      'supabase/functions/notify-dispatch/index.ts',
      'supabase/functions/notify-dispatch/dispatch.ts',
      'supabase/functions/_shared/index.ts',
      'supabase/functions/push-receipts/index.ts',
    ]);
    expect(plan).toEqual([
      [
        'check',
        '--config',
        'supabase/functions/deno.json',
        'supabase/functions/notify-dispatch/index.ts',
        'supabase/functions/push-receipts/index.ts',
      ],
      ['lint', '--config', 'supabase/functions/deno.json', 'supabase/functions'],
      [
        'test',
        '--config',
        'supabase/functions/deno.json',
        '--allow-net=127.0.0.1',
        '--no-prompt',
        'supabase/functions',
      ],
    ]);
  });
});
