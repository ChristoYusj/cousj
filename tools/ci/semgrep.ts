// The Semgrep gate (design 08 §18.1): Semgrep reads the code for known dangerous patterns. It runs the
// official image pinned by digest in tools/ci/versions.json, with the four registry packs fetched at run
// time (their licence allows internal use only, so they are never stored in the repository) and metrics
// off. Semgrep's own `--error` fails on any finding at all, so the gate reads the JSON report instead:
// it blocks ERROR, HIGH and CRITICAL (Semgrep's docs: ERROR equals HIGH), any hit of our own rules
// (`security.semgrep.rules.*`, from B03 on) and any scan error or warning (a timeout or a parse failure
// leaves a file unscanned). Inline `nosemgrep` comments are ignored (`--disable-nosem`, B01b review); a
// false positive is excluded in `.semgrepignore`, which the labeler marks security-critical; the file
// replaces Semgrep's default ignores, so it starts with `:include .gitignore` and those patterns
// (CONTRIBUTING.md, checked in semgrep.test.ts). The repository is mounted read-only. The static job and
// pnpm verify run it (B02a local-ci); it needs Docker, and it refuses an image that does not answer, with
// no network, the version pinned beside its digest.
// Usage: node tools/ci/semgrep.ts
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { pinnedImage, pinnedImageVersion } from './fetch-tool.ts';

const PACKS = ['p/typescript', 'p/react', 'p/secrets', 'p/owasp-top-ten'];
const BLOCKING = ['ERROR', 'HIGH', 'CRITICAL'];

interface Report {
  results?: {
    check_id: string;
    path: string;
    start: { line: number };
    extra: { severity: string };
  }[];
  errors?: { level?: string; message?: string }[];
}

export function blocking(report: unknown): string[] {
  const { results, errors = [] } = (report ?? {}) as Report;
  if (!Array.isArray(results)) return ['scan error: no results in the Semgrep report'];
  const findings = results
    .filter(
      (result) =>
        BLOCKING.includes(result.extra.severity) ||
        result.check_id.startsWith('security.semgrep.rules.'),
    )
    .map(
      (result) =>
        `${result.path}:${String(result.start.line)} ${result.extra.severity} ${result.check_id}`,
    );
  const scanErrors = errors.map((error) => `scan error: ${error.message ?? 'unknown'}`);
  return [...findings, ...scanErrors];
}

/** The scan's arguments; the docs and the design record are left out (anchored, so tools/docs stays in). */
export function semgrepArgs(): string[] {
  return [
    'semgrep',
    'scan',
    ...PACKS.flatMap((pack) => ['--config', pack]),
    '--metrics=off',
    '--disable-version-check',
    '--disable-nosem',
    '--exclude=/docs',
    '--exclude=/design',
    '--json',
    '--output',
    '/out/semgrep.json',
  ];
}

const QUIET = ['--env=SEMGREP_SEND_METRICS=off', '--env=SEMGREP_ENABLE_VERSION_CHECK=0'];

/** docker run's arguments: the repository read-only at /src, the report folder at /out, then the scan. */
export function dockerRunArgs(root: string, out: string, image: string): string[] {
  return [
    'run',
    '--rm',
    `--volume=${root.replace(/[\\/]$/, '')}:/src:ro`,
    `--volume=${out}:/out`,
    ...QUIET,
    image,
    ...semgrepArgs(),
  ];
}

/** The pinned image's version, asked with no network (Semgrep's version check would wait for one). */
export const semgrepVersionArgs = (image: string): string[] => [
  'run',
  '--rm',
  '--network=none',
  ...QUIET,
  image,
  'semgrep',
  '--version',
];

/** `semgrep --version` prints the version alone. */
export const semgrepVersionMatches = (output: string, pinned: string): boolean =>
  output.trim() === pinned;

/* v8 ignore next -- @preserve */
function main(): void {
  const image = pinnedImage('semgrep');
  const pinned = pinnedImageVersion('semgrep');
  const version = spawnSync('docker', semgrepVersionArgs(image), { encoding: 'utf8' });
  if (version.error !== undefined || !semgrepVersionMatches(version.stdout, pinned)) {
    console.error(
      `semgrep: Semgrep ${pinned} (${image}) is needed, through Docker: start Docker Desktop and run again (pnpm dev:doctor checks Docker)`,
    );
    console.error(version.error?.message ?? `${version.stdout}${version.stderr}`.slice(-2000));
    process.exit(1);
  }
  const out = mkdtempSync(join(tmpdir(), 'semgrep-'));
  const run = spawnSync('docker', dockerRunArgs(repoRoot, out, image), { encoding: 'utf8' });
  if (run.error !== undefined || run.status !== 0) {
    console.error(`semgrep: the scan did not run (exit ${String(run.status)})`);
    console.error(run.error?.message ?? `${run.stdout}${run.stderr}`.slice(-4000));
    process.exit(1);
  }
  const report: unknown = JSON.parse(readFileSync(join(out, 'semgrep.json'), 'utf8'));
  const findings = blocking(report);
  const total = (report as Report).results?.length ?? 0;
  if (findings.length > 0) {
    console.error('semgrep: refused (design 08 §18.1: block on High or any custom-rule hit)');
    for (const finding of findings) console.error(`  - ${finding}`);
    process.exit(1);
  }
  console.log(`semgrep: OK (${String(total)} findings, none blocking)`);
  for (const result of (report as Report).results ?? []) {
    console.log(
      `  note: ${result.path}:${String(result.start.line)} ${result.extra.severity} ${result.check_id}`,
    );
  }
}

/* v8 ignore next -- @preserve */
if (import.meta.main) main();
