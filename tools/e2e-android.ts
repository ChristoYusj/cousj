// pnpm e2e:android -- --suite <name> (design 09 §4; B04d): runs the Maestro flows of e2e/maestro tagged with
// the suite on the running emulator or the connected phone. Maestro is MAESTRO_BIN, else the pinned 2.11.0
// install of B04d (%LOCALAPPDATA%\cousj-tools, docs/devices.md), else `maestro` on the PATH.
// Usage: pnpm e2e:android -- --suite launch
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from './checks/lib/repo.ts';
import { cmdArgs } from './checks/lib/windows.ts';

export interface MaestroRun {
  command: string;
  args: string[];
}

export function maestroCommand(
  argv: string[],
  platform: string,
  environment: Record<string, string | undefined>,
  exists: (path: string) => boolean = existsSync,
): MaestroRun {
  const suite = argv[argv.indexOf('--suite') + 1];
  if (!argv.includes('--suite') || suite === undefined || !/^[a-z0-9-]+$/.test(suite)) {
    throw new Error('e2e:android: name the suite, as in pnpm e2e:android -- --suite <name>');
  }
  const pinned = join(
    environment['LOCALAPPDATA'] ?? '',
    'cousj-tools',
    'maestro-2.11.0',
    'maestro',
    'bin',
    platform === 'win32' ? 'maestro.bat' : 'maestro',
  );
  return {
    command: environment['MAESTRO_BIN'] ?? (exists(pinned) ? pinned : 'maestro'),
    args: ['test', join(repoRoot, 'e2e/maestro'), '--include-tags', suite],
  };
}

/** The exit code, and what to say when Maestro did not run to the end (B04d review round 2). */
export function maestroExit(result: { status: number | null; error?: Error }): {
  code: number;
  message?: string;
} {
  if (result.status !== null) return { code: result.status };
  return {
    code: 1,
    message:
      result.error === undefined
        ? 'e2e:android: Maestro was stopped before it finished'
        : `e2e:android: Maestro did not start (${result.error.message})`,
  };
}

/* v8 ignore next -- @preserve */
function main(): void {
  const run = maestroCommand(process.argv.slice(2), process.platform, process.env);
  // Maestro is a .bat on Windows: cmd.exe runs it, every word quoted (lib/windows.ts; B04d review).
  const windows = process.platform === 'win32';
  const result = spawnSync(
    windows ? 'cmd.exe' : run.command,
    windows ? cmdArgs(run.command, run.args) : run.args,
    {
      // No usage reports to Maestro's maker (ADR 0007).
      env: { ...process.env, MAESTRO_CLI_NO_ANALYTICS: '1' },
      stdio: 'inherit',
      windowsVerbatimArguments: windows,
    },
  );
  const exit = maestroExit(result);
  if (exit.message !== undefined) console.error(exit.message);
  process.exitCode = exit.code;
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
