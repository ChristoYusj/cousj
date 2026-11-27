// pnpm functions:test (design 09 §2 table: `deno test` on supabase/functions; §2.5: the functions are
// type-checked by `deno check`, not tsc; B13b): with the Deno that tools/ci/versions.json pins, refused if
// another version answers, it type-checks every function's entry point, lints the folder with deno lint
// (ESLint leaves Deno code out) and runs the tests, which may open sockets on 127.0.0.1 only.
// B02a setup-tools (audit of 26 Nov 2026, T12): a local Deno runs only if it is still the pin of versions.json,
// as osv-scanner does (fetch-tool's pinFindings); CI's Deno, on the PATH, is as before.
// Usage: node tools/ci/functions-test.ts   (Deno: pnpm setup:tools on a PC; CI puts fetch-tool's on the PATH)
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot, walk } from '../checks/lib/repo.ts';
import {
  loadVersions,
  pinFindings,
  selectAsset,
  sharedToolDir,
  toolsBinDir,
  toolVersion,
} from './fetch-tool.ts';

const DIR = 'supabase/functions';
const CONFIG = `${DIR}/deno.json`;

/**
 * A local install when there is one, else `deno` on the PATH (CI's install): `shared` first (the per-user
 * folder of `pnpm setup:tools`, given on a PC only), then fetch-tool's folder in this build folder.
 */
export function denoBinary(
  platform: string,
  exists: (path: string) => boolean,
  shared?: string,
): string {
  const file = platform === 'win32' ? 'deno.exe' : 'deno';
  const folders = [...(shared === undefined ? [] : [shared]), toolsBinDir(undefined)];
  return folders.map((folder) => join(folder, file)).find(exists) ?? 'deno';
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
  const pinned = toolVersion('deno');
  const shared =
    process.env['RUNNER_TEMP'] === undefined
      ? sharedToolDir('deno', pinned, process.env)
      : undefined;
  const deno = denoBinary(process.platform, existsSync, shared);
  const platform = `${process.platform}-${process.arch}`;
  const asset = selectAsset(loadVersions(), 'deno', platform);
  const pin = pinFindings('deno', deno, readFileSync, asset, platform, undefined, shared);
  if (pin.length > 0) {
    console.error(`functions:test: ${pin.join('; ')}`);
    process.exit(1);
  }
  const version = spawnSync(deno, ['--version'], { encoding: 'utf8' });
  if (version.error !== undefined || !versionMatches(version.stdout, pinned)) {
    console.error(
      `functions:test: Deno ${pinned} is needed (pnpm setup:tools); found ${version.error === undefined ? (version.stdout.split('\n')[0] ?? '') : 'none'}`,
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
