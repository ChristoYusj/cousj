import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './checks/lib/repo.ts';
import { maestroCommand } from './e2e-android.ts';

const FLOWS = join(repoRoot, 'e2e/maestro');

describe('maestroCommand: pnpm e2e:android -- --suite <name> (09 §4; B04d)', () => {
  it('runs the flows tagged with the suite, from e2e/maestro', () => {
    const run = maestroCommand(['--suite', 'launch'], 'linux', { MAESTRO_BIN: '/opt/maestro' });
    expect(run).toEqual({
      command: '/opt/maestro',
      args: ['test', FLOWS, '--include-tags', 'launch'],
    });
  });

  it('takes Maestro from MAESTRO_BIN, else the pinned install of B04d, else the PATH', () => {
    const local = 'C:/Users/x/AppData/Local';
    const pinned = join(local, 'cousj-tools', 'maestro-2.11.0', 'maestro', 'bin', 'maestro.bat');
    const args = ['--suite', 'smoke'];
    expect(maestroCommand(args, 'win32', { LOCALAPPDATA: local }, () => true).command).toBe(pinned);
    expect(maestroCommand(args, 'win32', { LOCALAPPDATA: local }, () => false).command).toBe(
      'maestro',
    );
  });

  it('refuses a missing suite name', () => {
    expect(() => maestroCommand([], 'linux', {})).toThrow(/--suite <name>/);
    expect(() => maestroCommand(['--suite'], 'linux', {})).toThrow(/--suite <name>/);
  });

  // B04d review: the suite reached the Windows shell unescaped, so 'launch&calc' ran a second command.
  it('takes a suite name of lower-case letters, digits and dashes only', () => {
    for (const suite of ['launch&calc', 'Launch', 'core flows', '"x"']) {
      expect(() => maestroCommand(['--suite', suite], 'win32', {}), suite).toThrow(
        /--suite <name>/,
      );
    }
    expect(maestroCommand(['--suite', 'e7-offline'], 'linux', {}).args).toContain('e7-offline');
  });
});
