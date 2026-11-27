import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../checks/lib/repo.ts';
import {
  blocking,
  containerName,
  dockerRemoveArgs,
  dockerRunArgs,
  SCAN_LIMIT_MS,
  semgrepArgs,
  semgrepVersionArgs,
  semgrepVersionMatches,
  VERSION_LIMIT_MS,
  versionContainerName,
  versionProblem,
} from './semgrep.ts';

const result = (check_id: string, severity: string) => ({
  check_id,
  path: 'tools/x.ts',
  start: { line: 3 },
  extra: { severity, message: 'm' },
});

describe('blocking (design 08 §18.1: block on High or any custom-rule hit)', () => {
  it('blocks ERROR, HIGH and CRITICAL, and any hit of our own rules', () => {
    const report = {
      results: [
        result('javascript.lang.security.audit.code-string-concat', 'ERROR'),
        result('a.high', 'HIGH'),
        result('a.critical', 'CRITICAL'),
        result('a.warning', 'WARNING'),
        result('a.medium', 'MEDIUM'),
        result('security.semgrep.rules.no-phone', 'INFO'),
      ],
      errors: [],
    };
    expect(blocking(report)).toEqual([
      'tools/x.ts:3 ERROR javascript.lang.security.audit.code-string-concat',
      'tools/x.ts:3 HIGH a.high',
      'tools/x.ts:3 CRITICAL a.critical',
      'tools/x.ts:3 INFO security.semgrep.rules.no-phone',
    ]);
  });

  it('blocks a scan error, so a scan that could not run never passes', () => {
    expect(
      blocking({ results: [], errors: [{ level: 'error', message: 'parse failed' }] }),
    ).toEqual(['scan error: parse failed']);
  });

  // B02b review (Codex): a timeout or a parse failure is a warning and the file goes unscanned.
  it('blocks a scan warning too, so a file Semgrep skipped never passes unread', () => {
    expect(
      blocking({
        results: [],
        errors: [{ level: 'warn', message: 'rule timed out in apps/console/src/unsafe.ts' }],
      }),
    ).toEqual(['scan error: rule timed out in apps/console/src/unsafe.ts']);
  });

  it('refuses a report that is not a Semgrep report', () => {
    expect(blocking({})).toEqual(['scan error: no results in the Semgrep report']);
  });
});

describe('semgrepArgs', () => {
  it('runs the four registry packs with metrics off and skips the docs and the design record', () => {
    const args = semgrepArgs().join(' ');
    for (const pack of ['p/typescript', 'p/react', 'p/secrets', 'p/owasp-top-ten']) {
      expect(args).toContain(`--config ${pack}`);
    }
    expect(args).toContain('--metrics=off');
    expect(args).toContain('--exclude=/docs');
    expect(args).toContain('--exclude=/design');
  });

  // B01b review round 2: an inline nosemgrep comment would hide a finding in a file the label never sees.
  it('ignores inline nosemgrep comments, so no finding is hidden in the code', () => {
    expect(semgrepArgs()).toContain('--disable-nosem');
  });

  // B01b /code-review high: a .semgrepignore replaces Semgrep's built-in ignore list, so without these
  // lines the scan would read node_modules and the build outputs, time out, and block every pull request.
  it("keeps Semgrep's default ignores in a root .semgrepignore, when there is one", () => {
    const path = join(repoRoot, '.semgrepignore');
    if (!existsSync(path)) return;
    const lines = readFileSync(path, 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim());
    expect(lines).toContain(':include .gitignore');
    expect(lines.some((line) => /^\/?(\*\*\/)?node_modules\/?$/.test(line))).toBe(true);
  });
});

// B02a local-ci: pnpm verify runs the same scan as the static job, on the same pinned image.
describe('the local Semgrep run (B02a local-ci)', () => {
  const image = `docker.io/semgrep/semgrep@sha256:${'a'.repeat(64)}`;

  it('mounts the repository read-only and the report folder apart, then runs the pinned image', () => {
    const args = dockerRunArgs('C:\\dev\\cousj\\', 'C:\\tmp\\semgrep-1', image);
    expect(args.slice(0, 2)).toEqual(['run', '--rm']);
    expect(args).toContain('--volume=C:\\dev\\cousj:/src:ro');
    expect(args).toContain('--volume=C:\\tmp\\semgrep-1:/out');
    expect(args).toContain('--env=SEMGREP_SEND_METRICS=off');
    expect(args).toContain('--env=SEMGREP_ENABLE_VERSION_CHECK=0');
    expect(args.slice(args.indexOf(image) + 1)).toEqual(semgrepArgs());
    expect(dockerRunArgs('/home/runner/work/cousj/', '/tmp/x', image)).toContain(
      '--volume=/home/runner/work/cousj:/src:ro',
    );
  });

  it('asks the pinned image for its version with no network and no version check', () => {
    expect(semgrepVersionArgs(image)).toEqual([
      'run',
      '--rm',
      '--network=none',
      '--env=SEMGREP_SEND_METRICS=off',
      '--env=SEMGREP_ENABLE_VERSION_CHECK=0',
      image,
      'semgrep',
      '--version',
    ]);
  });

  it('accepts only the pinned version', () => {
    expect(semgrepVersionMatches('1.179.0\n', '1.179.0')).toBe(true);
    expect(semgrepVersionMatches('1.179.01\n', '1.179.0')).toBe(false);
    expect(semgrepVersionMatches('1.178.0\n', '1.179.0')).toBe(false);
    expect(semgrepVersionMatches('', '1.179.0')).toBe(false);
  });
});

// B02a local-ci, round 1 of the review: one message for each way the version check can fail.
describe('the Semgrep version check, round 1 review (B02a local-ci)', () => {
  const image = `docker.io/semgrep/semgrep@sha256:${'a'.repeat(64)}`;
  const ran = (status: number | null, stdout: string, stderr = '') => ({ status, stdout, stderr });

  it('passes when the image answers the pinned version', () => {
    expect(versionProblem(ran(0, '1.179.0\n'), '1.179.0', image)).toBeUndefined();
  });

  it('says Docker was not found only when docker could not be started', () => {
    const missing = { ...ran(null, ''), error: new Error('spawnSync docker ENOENT') };
    expect(versionProblem(missing, '1.179.0', image)).toBe(
      `semgrep: docker was not found (spawnSync docker ENOENT). Semgrep 1.179.0 (${image}) runs through Docker: install or start Docker Desktop (pnpm dev:doctor checks Docker)`,
    );
  });

  it('says docker could not run the image, with what docker said, when docker fails', () => {
    const failed = ran(125, '', 'Unable to find image locally\nerror pulling image');
    expect(versionProblem(failed, '1.179.0', image)).toBe(
      `semgrep: docker could not run ${image} (exit 125): Docker is not running, or the image could not be pulled (pnpm dev:doctor checks Docker)\nUnable to find image locally\nerror pulling image`,
    );
  });

  it('names both versions when the image answers another one, and does not blame Docker', () => {
    const problem = versionProblem(ran(0, '1.179.0\n'), '1.178.0', image);
    expect(problem).toBe(
      `semgrep: the image answered "1.179.0", but tools/ci/versions.json pins Semgrep 1.178.0 beside its digest: the version and the digest disagree (${image})`,
    );
    expect(problem).not.toContain('Docker Desktop');
  });
});

// B02a time limits (audit of 26 Nov 2026, T2): a hang ends in minutes, and a run stopped for time fails.
describe('the time limits of the Semgrep run (B02a time limits)', () => {
  const image = `docker.io/semgrep/semgrep@sha256:${'a'.repeat(64)}`;
  const without = (args: string[], name: string): string[] =>
    args.filter((arg) => arg !== `--name=${name}`);

  it('names the scan container, so the limit can remove the container and not only end docker', () => {
    const args = dockerRunArgs('/repo', '/tmp/x', image, 'cousj-semgrep-77');
    expect(args.slice(0, 3)).toEqual(['run', '--rm', '--name=cousj-semgrep-77']);
    expect(without(args, 'cousj-semgrep-77')).toEqual(dockerRunArgs('/repo', '/tmp/x', image));
    expect(dockerRunArgs('/repo', '/tmp/x', image).join(' ')).not.toContain('--name');
    expect(containerName(77)).toBe('cousj-semgrep-77');
  });

  // Review round 1: without a name, only docker.exe ended at the limit and the container ran on.
  it('names the version-check container too, and changes no other argument', () => {
    const args = semgrepVersionArgs(image, 'cousj-semgrep-version-77');
    expect(args.slice(0, 3)).toEqual(['run', '--rm', '--name=cousj-semgrep-version-77']);
    expect(without(args, 'cousj-semgrep-version-77')).toEqual(semgrepVersionArgs(image));
    expect(semgrepVersionArgs(image).join(' ')).not.toContain('--name');
    expect(versionContainerName(77)).toBe('cousj-semgrep-version-77');
    expect(versionContainerName(77)).not.toBe(containerName(77));
  });

  // Review round 1: `docker kill` refuses a container that was created but never started, and --rm never
  // removes that one, so its name would stay taken. `docker rm -f` ends and removes it in both states.
  it('removes a container by force at the limit, with fixed arguments', () => {
    expect(dockerRemoveArgs('cousj-semgrep-77')).toEqual(['rm', '-f', 'cousj-semgrep-77']);
  });

  // The static job of pr-checks.yml runs this script too, cold image pull included, and ends itself at its
  // own timeout-minutes: a limit below that would add a new way to fail there (review round 1).
  it('sets no limit below the timeout of the static job, so in CI only the job limit can fire', () => {
    const workflow = readFileSync(join(repoRoot, '.github/workflows/pr-checks.yml'), 'utf8');
    const job = /^ {2}static:\r?\n(?: {4}.*\r?\n|\r?\n)*? {4}timeout-minutes: (\d+)\r?$/m.exec(
      workflow,
    );
    const jobMs = Number(job?.[1]) * 60_000;
    expect(jobMs).toBeGreaterThan(0);
    expect(VERSION_LIMIT_MS).toBeGreaterThanOrEqual(jobMs);
    expect(SCAN_LIMIT_MS).toBeGreaterThanOrEqual(jobMs);
  });
});
