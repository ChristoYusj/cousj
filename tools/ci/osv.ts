// The osv-scanner gate (design 08 §18.1): osv-scanner checks every library version in pnpm-lock.yaml
// against the public OSV list of known security holes. It exits 0 even when it could not reach that list
// (proven on Sat 17 Oct 2026), so the gate also fails on any error it reports. Only the app's lockfile is
// scanned: the design-time tools under design/ never ship (decisions log, B02b). B02a local-ci: pnpm verify
// runs it too, with fetch-tool's local install when there is one, and it refuses any version but the pin.
// Usage: node tools/ci/osv.ts   (osv-scanner: node tools/ci/fetch-tool.ts osv-scanner; CI puts it on the PATH)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { toolVersion } from './fetch-tool.ts';

export function osvVerdict(exit: number, stderr: string): string[] {
  const error = stderr.split(/\r?\n/).find((line) => /\berror\b/i.test(line));
  if (error !== undefined) {
    return [`osv-scanner reported an error, so the result cannot be trusted: ${error.trim()}`];
  }
  return exit === 0 ? [] : [`osv-scanner found known vulnerabilities (exit ${String(exit)})`];
}

/** The scan's arguments, the same in CI and in pnpm verify. */
export const osvArgs = (): string[] => ['scan', 'source', '--lockfile=pnpm-lock.yaml'];

/** fetch-tool's local install when there is one, else `osv-scanner` on the PATH (CI's install). */
export function osvBinary(platform: string, exists: (path: string) => boolean): string {
  const local = join(
    repoRoot,
    'node_modules',
    '.cache',
    'tools',
    'bin',
    platform === 'win32' ? 'osv-scanner.exe' : 'osv-scanner',
  );
  return exists(local) ? local : 'osv-scanner';
}

/** `osv-scanner --version` names the pinned version on a line of its own. */
export function osvVersionMatches(output: string, pinned: string): boolean {
  return new RegExp(`^osv-scanner version: ${pinned.replace(/\./g, '\\.')}\\r?$`, 'm').test(output);
}

/* v8 ignore next -- @preserve */
function main(): void {
  const osv = osvBinary(process.platform, existsSync);
  const pinned = toolVersion('osv-scanner');
  const version = spawnSync(osv, ['--version'], { encoding: 'utf8' });
  if (version.error !== undefined || !osvVersionMatches(version.stdout, pinned)) {
    console.error(
      `osv: osv-scanner ${pinned} is needed (node tools/ci/fetch-tool.ts osv-scanner); found ${version.error === undefined ? (version.stdout.split(/\r?\n/)[0] ?? '') : 'none'}`,
    );
    process.exit(1);
  }
  const run = spawnSync(osv, osvArgs(), { cwd: repoRoot, encoding: 'utf8' });
  if (run.error !== undefined) {
    console.error(`osv: ${run.error.message}`);
    process.exit(1);
  }
  process.stdout.write(run.stdout);
  process.stderr.write(run.stderr);
  const findings = osvVerdict(run.status ?? 1, run.stderr);
  if (findings.length > 0) {
    console.error('osv: refused (design 08 §18.1)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log('osv: OK (no known vulnerability in pnpm-lock.yaml)');
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
