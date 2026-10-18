import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { expoCommand } from './expo.ts';
import { repoRoot } from './checks/lib/repo.ts';

describe('expoCommand: the Expo CLI with APP_ENV set, on Windows and Linux (review round 1)', () => {
  it('runs the hoisted CLI with this Node in apps/mobile, with the profile in APP_ENV', () => {
    const run = expoCommand('development', ['start', '--dev-client', '--localhost']);
    expect(run.command).toBe(process.execPath);
    expect(run.args).toEqual([
      join(repoRoot, 'node_modules/expo/bin/cli'),
      'start',
      '--dev-client',
      '--localhost',
    ]);
    expect(run.cwd).toBe(join(repoRoot, 'apps/mobile'));
    expect(run.env['APP_ENV']).toBe('development');
  });

  it('refuses a profile that does not exist', () => {
    expect(() => expoCommand('prod', ['export'])).toThrow(/development, e2e, staging, production/);
  });
});
