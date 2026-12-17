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
// no network, the version pinned beside its digest. Both docker runs have a time limit (audit of 26 Nov
// 2026, T2): at the limit the docker process tree is ended and the named container is removed by force
// (`docker rm -f`), and the script fails with one line that says so. A run stopped for time never passes.
// The image is pulled first, by this script (CI outages, Wed 16 Dec 2026: auth.docker.io answered 429): the same
// pinned digest through mirror.gcr.io, then from Docker Hub, retried with a growing wait (ensureImage); both
// docker runs then use `--pull=never`. A digest names the content, and docker checks it on every pull, so the
// mirror can serve that image or nothing.
// Usage: node tools/ci/semgrep.ts
import { spawnSync } from 'node:child_process';
import { bounded, limitMessage, TIME_LIMIT_EXIT } from '../checks/lib/bounded.ts';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { repoRoot } from '../checks/lib/repo.ts';
import { pinnedImage, pinnedImageVersion } from './fetch-tool.ts';

// The time limits. Measured normal time: the whole CI step (the image pull, the version check and the scan)
// took 49 s in the static job of pr-checks run 46043893260 (Fri 27 Nov 2026); no local time is recorded,
// since the two local runs of 26 Nov hung. The static job also runs this script and ends itself at 15
// minutes (timeout-minutes). Neither limit is below that (semgrep.test.ts reads the number from
// pr-checks.yml), so in CI only the job's own limit can fire and a slow run that passed before still passes.
/** The rules' own tests: seconds, with no network and no packs; never below the static job's own limit. */
export const RULES_TEST_LIMIT_MS = 15 * 60_000;
/** The version check: seconds once the image is there; on first use it also pulls the image. */
export const VERSION_LIMIT_MS = 15 * 60_000;
/** The scan: under 49 s in CI, so about 18 times that. */
export const SCAN_LIMIT_MS = 15 * 60_000;
/** One docker pull: a cold pull is part of the 49 s above; never below the static job's own limit. */
export const PULL_LIMIT_MS = 15 * 60_000;
/** docker image inspect answers at once; this only ends a hung Docker. */
const INSPECT_LIMIT_MS = 60_000;

// The containers are named: ending docker.exe does not stop a container. `docker rm -f <name>`
// ends and removes it, also one that was created but never started, which `docker kill` refuses and --rm
// leaves behind with its name taken.
export const containerName = (pid: number): string => `cousj-semgrep-${String(pid)}`;
export const versionContainerName = (pid: number): string => `cousj-semgrep-version-${String(pid)}`;
export const testContainerName = (pid: number): string => `cousj-semgrep-test-${String(pid)}`;
export const dockerRemoveArgs = (name: string): string[] => ['rm', '-f', name];

const PACKS = ['p/typescript', 'p/react', 'p/secrets', 'p/owasp-top-ten'];
const BLOCKING = ['ERROR', 'HIGH', 'CRITICAL'];

/** Our own rules (08 §15.3, 06 R-2), in the repository: each `<name>.yaml` has a fixture `<name>.tsx` in TESTS_DIR. */
export const RULES_DIR = 'security/semgrep/rules';
/** The fixtures of planted and clean cases. The scan leaves them out: their planted cases would be findings. */
export const TESTS_DIR = 'security/semgrep/tests';
/** Semgrep names a rule by its folder, dotted, so every hit of ours carries this prefix. */
export const RULE_PREFIX = `${RULES_DIR.replaceAll('/', '.')}.`;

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
        BLOCKING.includes(result.extra.severity) || result.check_id.startsWith(RULE_PREFIX),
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
    '--config',
    RULES_DIR,
    '--metrics=off',
    '--disable-version-check',
    '--disable-nosem',
    '--exclude=/docs',
    '--exclude=/design',
    `--exclude=/${TESTS_DIR}`,
    '--json',
    '--output',
    '/out/semgrep.json',
  ];
}

/**
 * `semgrep --test`: each rule file of RULES_DIR against its fixture in TESTS_DIR, where `// ruleid: <id>` marks
 * the line that must be reported and `// ok: <id>` one that must not. It exits 0 even when a case fails, so the
 * report is read (rulesTestProblems).
 */
export function semgrepTestArgs(): string[] {
  return [
    'semgrep',
    'scan',
    '--test',
    '--config',
    RULES_DIR,
    TESTS_DIR,
    '--metrics=off',
    '--disable-version-check',
    '--json',
  ];
}

interface TestReport {
  config_missing_tests?: string[];
  config_with_errors?: string[];
  results?: Record<
    string,
    { checks?: Record<string, { passed?: boolean; errors?: { message?: string }[] }> }
  >;
}

/** What is wrong with the test report: a case missed or wrongly reported, an error, a rule with no fixture. */
export function rulesTestProblems(report: unknown): string[] {
  const {
    config_missing_tests = [],
    config_with_errors = [],
    results,
  } = (report ?? {}) as TestReport;
  if (results === undefined || typeof results !== 'object') {
    return ['rule test error: no results in the Semgrep test report'];
  }
  const problems: string[] = [];
  for (const file of Object.values(results)) {
    for (const [id, check] of Object.entries(file.checks ?? {})) {
      if (check.passed !== true) {
        problems.push(
          `rule test failed: ${id} (a planted case was missed, or a clean case was reported)`,
        );
      }
      for (const error of check.errors ?? []) {
        problems.push(`rule test error in ${id}: ${error.message ?? 'unknown'}`);
      }
    }
  }
  if (Object.keys(results).length === 0) problems.push('rule test error: no rule was tested');
  for (const file of config_missing_tests) problems.push(`rule has no fixture: ${file}`);
  for (const file of config_with_errors) problems.push(`rule has an error: ${file}`);
  return problems;
}

// The image is pulled by ensureImage, bounded and retried: docker run never pulls on its own.
const QUIET = [
  '--pull=never',
  '--env=SEMGREP_SEND_METRICS=off',
  '--env=SEMGREP_ENABLE_VERSION_CHECK=0',
];

/** docker run's arguments: the repository read-only at /src, the report folder at /out, then the scan. */
export function dockerRunArgs(root: string, out: string, image: string, name?: string): string[] {
  return [
    'run',
    '--rm',
    ...(name === undefined ? [] : [`--name=${name}`]),
    `--volume=${root.replace(/[\\/]$/, '')}:/src:ro`,
    `--volume=${out}:/out`,
    ...QUIET,
    image,
    ...semgrepArgs(),
  ];
}

/** docker run's arguments for the rules' tests: the repository read-only, no network at all (they need no pack). The JSON report is on stdout. */
export function dockerTestRunArgs(root: string, image: string, name?: string): string[] {
  return [
    'run',
    '--rm',
    ...(name === undefined ? [] : [`--name=${name}`]),
    '--network=none',
    `--volume=${root.replace(/[\\/]$/, '')}:/src:ro`,
    ...QUIET,
    image,
    ...semgrepTestArgs(),
  ];
}

/** The pinned image's version, asked with no network (Semgrep's version check would wait for one). */
export const semgrepVersionArgs = (image: string, name?: string): string[] => [
  'run',
  '--rm',
  ...(name === undefined ? [] : [`--name=${name}`]),
  '--network=none',
  ...QUIET,
  image,
  'semgrep',
  '--version',
];

/** `semgrep --version` prints the version alone. */
export const semgrepVersionMatches = (output: string, pinned: string): boolean =>
  output.trim() === pinned;

/**
 * Why the version check failed, one message for each cause, or undefined when it passed: docker could not be
 * started, docker could not run the image (Docker down, or the pull failed), or the image answered another
 * version than the one versions.json writes beside its digest.
 */
export function versionProblem(
  run: { error?: Error; status: number | null; stdout: string; stderr: string },
  pinned: string,
  image: string,
): string | undefined {
  if (run.error !== undefined) {
    return `semgrep: docker was not found (${run.error.message}). Semgrep ${pinned} (${image}) runs through Docker: install or start Docker Desktop (pnpm dev:doctor checks Docker)`;
  }
  if (run.status !== 0) {
    return `semgrep: docker could not run ${image} (exit ${String(run.status)}): Docker is not running, or the image could not be pulled (pnpm dev:doctor checks Docker)\n${`${run.stdout}${run.stderr}`.slice(-2000)}`;
  }
  if (!semgrepVersionMatches(run.stdout, pinned)) {
    return `semgrep: the image answered "${run.stdout.trim()}", but tools/ci/versions.json pins Semgrep ${pinned} beside its digest: the version and the digest disagree (${image})`;
  }
  return undefined;
}

/** The waits before each retry of the pull: 3 retries, each wait longer, under two minutes in all. */
export const PULL_DELAYS_MS: readonly number[] = [10_000, 30_000, 60_000];

const DOCKER_HUB = /^docker\.io\/([\w.-]+(?:\/[\w.-]+)*)(@sha256:[0-9a-f]{64})$/;

/**
 * Where a pinned image is pulled from, in order. An image of Docker Hub pinned by a digest is pulled through
 * mirror.gcr.io (Google's public cache of Docker Hub) first, by the same digest, then from Docker Hub. Any
 * other reference (no digest, another registry) is pulled only from where it says.
 */
export function pullRefs(ref: string): string[] {
  const match = DOCKER_HUB.exec(ref);
  if (match === null) return [ref];
  const [, path = '', digest = ''] = match;
  const repository = path.includes('/') ? path : `library/${path}`;
  return [`mirror.gcr.io/${repository}${digest}`, ref];
}

interface Ran {
  status: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
  error?: Error;
}

/** docker, its clock and its log line; the tests plant their own docker, so they never pull. */
export interface PullDeps {
  run: (args: string[], label: string, limitMs: number) => Promise<Ran>;
  sleep: (ms: number) => Promise<void>;
  log: (line: string) => void;
}

/** The image to run (a reference of pullRefs), or why there is none: the last failed run, or a time limit. */
export type Pulled = { ref: string } | { failure: Ran } | { timedOut: true };

/**
 * Makes the pinned image present. An image already there under any reference of pullRefs is used as it is.
 * Otherwise each reference is pulled in turn, and the round is retried after each wait of PULL_DELAYS_MS. Docker
 * that cannot start, or a pull stopped at its time limit, ends it at once: neither is a passing outage.
 */
export async function ensureImage(pinned: string, deps: PullDeps): Promise<Pulled> {
  const refs = pullRefs(pinned);
  for (const ref of refs) {
    const found = await deps.run(
      ['image', 'inspect', '--format', '{{.Id}}', ref],
      'semgrep: the image check (docker image inspect)',
      INSPECT_LIMIT_MS,
    );
    if (found.error !== undefined) return { failure: found };
    if (found.status === 0 && !found.timedOut) return { ref };
  }
  let last: Ran | undefined;
  for (let round = 0; round <= PULL_DELAYS_MS.length; round += 1) {
    if (round > 0) {
      const wait = PULL_DELAYS_MS[round - 1] ?? 0;
      deps.log(
        `semgrep: no registry gave the image, retry ${String(round)} of ${String(PULL_DELAYS_MS.length)} in ${String(wait / 1000)} s`,
      );
      await deps.sleep(wait);
    }
    for (const ref of refs) {
      const pulled = await deps.run(
        ['pull', ref],
        'semgrep: the image pull (docker pull)',
        PULL_LIMIT_MS,
      );
      if (pulled.timedOut) return { timedOut: true };
      if (pulled.error !== undefined) return { failure: pulled };
      if (pulled.status === 0) return { ref };
      last = pulled;
      deps.log(
        `semgrep: docker pull ${ref} failed (exit ${String(pulled.status)}): ${`${pulled.stdout}${pulled.stderr}`.trim().slice(-300)}`,
      );
    }
  }
  return { failure: last ?? { status: null, stdout: '', stderr: '', timedOut: false } };
}

/** At the limit: removes the named container by force. Bounded itself, and its own failure changes nothing. */
const removeContainer = (name: string) => (): void =>
  void spawnSync('docker', dockerRemoveArgs(name), { stdio: 'ignore', timeout: 30_000 });

/* v8 ignore next -- @preserve */
async function main(): Promise<void> {
  const pinnedRef = pinnedImage('semgrep');
  const pinned = pinnedImageVersion('semgrep');
  const pulled = await ensureImage(pinnedRef, {
    run: (args, label, limitMs) => bounded('docker', args, { label, limitMs }),
    sleep: (ms) => new Promise((done) => setTimeout(done, ms)),
    log: (line) => {
      console.error(line);
    },
  });
  if ('timedOut' in pulled) {
    console.error(limitMessage('semgrep: the image pull (docker pull)', PULL_LIMIT_MS));
    process.exit(TIME_LIMIT_EXIT);
  }
  if ('failure' in pulled) {
    console.error(
      versionProblem(pulled.failure, pinned, pinnedRef) ?? 'semgrep: the image pull failed',
    );
    process.exit(1);
  }
  const image = pulled.ref;
  const versionName = versionContainerName(process.pid);
  const version = await bounded('docker', semgrepVersionArgs(image, versionName), {
    label: 'semgrep: the version check (docker run)',
    limitMs: VERSION_LIMIT_MS,
    onLimit: removeContainer(versionName),
  });
  if (version.timedOut) {
    console.error(limitMessage('semgrep: the version check (docker run)', VERSION_LIMIT_MS));
    process.exit(TIME_LIMIT_EXIT);
  }
  const problem = versionProblem(version, pinned, image);
  if (problem !== undefined) {
    console.error(problem);
    process.exit(1);
  }
  const out = mkdtempSync(join(tmpdir(), 'semgrep-'));
  const testName = testContainerName(process.pid);
  const tested = await bounded('docker', dockerTestRunArgs(repoRoot, image, testName), {
    label: "semgrep: the rules' own tests (docker run)",
    limitMs: RULES_TEST_LIMIT_MS,
    onLimit: removeContainer(testName),
  });
  if (tested.timedOut) {
    console.error(limitMessage("semgrep: the rules' own tests (docker run)", RULES_TEST_LIMIT_MS));
    process.exit(TIME_LIMIT_EXIT);
  }
  // Exit 1 is a failed case: its report names it. Any other exit, or no report, is a run that did not run.
  if (tested.error !== undefined || (tested.status !== 0 && tested.status !== 1)) {
    console.error(`semgrep: the rules' own tests did not run (exit ${String(tested.status)})`);
    console.error(tested.error?.message ?? `${tested.stdout}${tested.stderr}`.slice(-4000));
    process.exit(1);
  }
  let testReport: unknown;
  try {
    testReport = JSON.parse(tested.stdout) as unknown;
  } catch {
    console.error("semgrep: the rules' own tests gave no report");
    console.error(`${tested.stdout}${tested.stderr}`.slice(-4000));
    process.exit(1);
  }
  const testProblems = rulesTestProblems(testReport);
  if (testProblems.length > 0) {
    console.error('semgrep: refused (our own rules do not pass their fixtures, design 08 §15.3)');
    for (const problem of testProblems) console.error(`  - ${problem}`);
    process.exit(1);
  }
  const name = containerName(process.pid);
  const run = await bounded('docker', dockerRunArgs(repoRoot, out, image, name), {
    label: 'semgrep: the scan (docker run)',
    limitMs: SCAN_LIMIT_MS,
    onLimit: removeContainer(name),
  });
  if (run.timedOut) {
    console.error(limitMessage('semgrep: the scan (docker run)', SCAN_LIMIT_MS));
    process.exit(TIME_LIMIT_EXIT);
  }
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
if (import.meta.main) await main();
