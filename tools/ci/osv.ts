// The osv-scanner gate (design 08 §18.1): osv-scanner checks every library version in pnpm-lock.yaml
// against the public OSV list of known security holes. It exits 0 even when it could not reach that list
// (proven on Sat 17 Oct 2026), so the gate also fails on any error it reports. Only the app's lockfile is
// scanned: the design-time tools under design/ never ship (decisions log, B02b).
// Usage: node tools/ci/osv.ts   (osv-scanner on the PATH: node tools/ci/fetch-tool.ts osv-scanner)
import { spawnSync } from 'node:child_process';
import { repoRoot } from '../checks/lib/repo.ts';

export function osvVerdict(exit: number, stderr: string): string[] {
  const error = stderr.split(/\r?\n/).find((line) => /\berror\b/i.test(line));
  if (error !== undefined) {
    return [`osv-scanner reported an error, so the result cannot be trusted: ${error.trim()}`];
  }
  return exit === 0 ? [] : [`osv-scanner found known vulnerabilities (exit ${String(exit)})`];
}

/* v8 ignore next -- @preserve */
function main(): void {
  const run = spawnSync('osv-scanner', ['scan', 'source', '--lockfile=pnpm-lock.yaml'], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
  if (run.error !== undefined) {
    console.error(
      `osv: ${run.error.message} (install it with node tools/ci/fetch-tool.ts osv-scanner)`,
    );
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
