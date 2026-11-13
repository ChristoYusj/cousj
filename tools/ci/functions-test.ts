// pnpm functions:test (design 09 §2 table: `deno test` on supabase/functions; §2.5: the functions are
// type-checked by `deno check`, not tsc; B13b): with the Deno that tools/ci/versions.json pins, refused if
// another version answers, it type-checks every function's entry point, lints the folder with deno lint
// (ESLint leaves Deno code out) and runs the tests, which may open sockets on 127.0.0.1 only.
// Usage: node tools/ci/functions-test.ts   (Deno: node tools/ci/fetch-tool.ts deno, which CI puts on the PATH)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot, walk } from '../checks/lib/repo.ts';
import { toolVersion } from './fetch-tool.ts';

const DIR = 'supabase/functions';
const CONFIG = `${DIR}/deno.json`;

/** fetch-tool's local install when there is one, else `deno` on the PATH (CI's install). */
export function denoBinary(platform: string, exists: (path: string) => boolean): string {
  const local = join(
    repoRoot,
    'node_modules',
    '.cache',
    'tools',
    'bin',
    platform === 'win32' ? 'deno.exe' : 'deno',
  );
  return exists(local) ? local : 'deno';
}

/** `deno --version` names the pinned version on its first line. */
export function versionMatches(output: string, pinned: string): boolean {
  return new RegExp(`^deno ${pinned.replace(/\./g, '\\.')} `).test(output);
}

/** The three Deno runs, in order: check every entry point, lint, test. */
export function steps(files: string[]): string[][] {
  const entries = files.filter((path) => /^supabase\/functions\/[^/_][^/]*\/index\.ts$/.test(path));
  return [
    ['check', '--config', CONFIG, ...entries],
    ['lint', '--config', CONFIG, DIR],
    ['test', '--config', CONFIG, '--allow-net=127.0.0.1', '--no-prompt', DIR],
  ];
}

/* v8 ignore next -- @preserve */
function main(): void {
  const deno = denoBinary(process.platform, existsSync);
  const version = spawnSync(deno, ['--version'], { encoding: 'utf8' });
  const pinned = toolVersion('deno');
  if (version.error !== undefined || !versionMatches(version.stdout, pinned)) {
    console.error(
      `functions:test: Deno ${pinned} is needed (node tools/ci/fetch-tool.ts deno); found ${version.error === undefined ? (version.stdout.split('\n')[0] ?? '') : 'none'}`,
    );
    process.exit(1);
  }
  for (const args of steps(walk(DIR))) {
    const run = spawnSync(deno, args, { cwd: repoRoot, stdio: 'inherit' });
    if (run.status !== 0) process.exit(run.status ?? 1);
  }
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
