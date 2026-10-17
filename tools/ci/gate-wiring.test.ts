// The merge gate's own wiring (B02a review): ci-ok cannot pass by being skipped, it needs every other
// job, and a change to any file of the gate is labelled security-critical.
import { readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import config from '../vitest.config.ts';

const repoFile = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

interface Workflow {
  jobs: Record<string, { if?: string; needs?: string[] }>;
}

describe('pr-checks.yml ci-ok', () => {
  const workflow = parse(repoFile('.github/workflows/pr-checks.yml')) as Workflow;
  const ciOk = workflow.jobs['ci-ok'];

  it('runs on every event, drafts included, so no skipped ci-ok can count as a pass', () => {
    expect(ciOk?.if).toBe('always()');
  });

  it('needs every other job of the workflow', () => {
    const others = Object.keys(workflow.jobs).filter((job) => job !== 'ci-ok');
    expect([...(ciOk?.needs ?? [])].sort()).toEqual(others.sort());
  });
});

describe('the security-critical label covers the merge gate', () => {
  const config = parse(repoFile('.github/labeler.yml')) as Record<
    string,
    { 'changed-files': { 'any-glob-to-any-file': string[] }[] }[]
  >;
  const globs = (config['security-critical'] ?? []).flatMap((rule) =>
    rule['changed-files'].flatMap((entry) => entry['any-glob-to-any-file']),
  );

  it.each([
    '.github/workflows/pr-checks.yml',
    '.github/labeler.yml',
    '.github/actionlint.yaml',
    '.github/actions/setup-pnpm/action.yml',
    'tools/ci/versions.json',
    'tools/checks/no-skipped-tests.ts',
    'tools/vitest.config.ts',
    'security/gitleaks.toml',
    '.gitleaksignore',
    'infra/scripts/deploy.sh',
  ])('labels %s', (path) => {
    expect(globs.some((glob) => matchesGlob(path, glob))).toBe(true);
  });
});

describe('the B02b scanners in static', () => {
  const steps =
    (
      parse(repoFile('.github/workflows/pr-checks.yml')) as {
        jobs: Record<string, { steps: { run?: string }[] }>;
      }
    ).jobs['static']?.steps.map((step) => step.run ?? '') ?? [];

  it.each(['node tools/ci/semgrep.ts', 'node tools/ci/osv.ts', 'pnpm audit --audit-level high'])(
    'runs %s',
    (command) => {
      expect(steps.some((run) => run.includes(command))).toBe(true);
    },
  );
});

describe('dependabot.yml', () => {
  const config = (): {
    updates: {
      'package-ecosystem': string;
      cooldown?: Record<string, number>;
      'commit-message'?: { prefix?: string };
    }[];
  } =>
    parse(repoFile('.github/dependabot.yml')) as {
      updates: {
        'package-ecosystem': string;
        cooldown?: Record<string, number>;
        'commit-message'?: { prefix?: string };
      }[];
    };

  it('waits at least 7 days, as pnpm refuses versions younger than that (minimumReleaseAge)', () => {
    for (const update of config().updates) {
      for (const [key, days] of Object.entries(update.cooldown ?? {})) {
        expect(days, `${update['package-ecosystem']} ${key}`).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it('writes PR titles the PR-title check accepts', () => {
    const prefixes = config().updates.map((update) => update['commit-message']?.prefix);
    expect(prefixes).toEqual(['build(deps)', 'ci(deps)']);
  });
});

describe('the B02c licence check and coverage floor', () => {
  const steps =
    (
      parse(repoFile('.github/workflows/pr-checks.yml')) as {
        jobs: Record<string, { steps: { run?: string }[] }>;
      }
    ).jobs['static']?.steps.map((step) => step.run ?? '') ?? [];
  const scripts = (path: string): Record<string, string> =>
    (JSON.parse(repoFile(path)) as { scripts: Record<string, string> }).scripts;

  it('runs the licence check in static and in pnpm verify (design 09 A3)', () => {
    expect(steps.some((run) => run.includes('node tools/checks/licences.ts'))).toBe(true);
    expect(scripts('package.json')['verify']).toContain('node tools/checks/licences.ts');
  });

  it('enforces 90 % of lines and branches in tools/ on every pnpm test (design 09 §4.12)', () => {
    expect(scripts('tools/package.json')['test']).toBe('vitest run --coverage');
    const coverage = config.test?.coverage as {
      provider?: string;
      thresholds?: { lines?: number; branches?: number };
    };
    expect(coverage.provider).toBe('v8');
    expect(coverage.thresholds?.lines).toBeGreaterThanOrEqual(90);
    expect(coverage.thresholds?.branches).toBeGreaterThanOrEqual(90);
  });

  it.each(['security/licence-exceptions.yaml', 'security/osi-licences.json'])(
    'labels %s security-critical, since an entry relaxes the gate',
    (path) => {
      const labeler = parse(repoFile('.github/labeler.yml')) as Record<
        string,
        { 'changed-files': { 'any-glob-to-any-file': string[] }[] }[]
      >;
      const globs = (labeler['security-critical'] ?? []).flatMap((rule) =>
        rule['changed-files'].flatMap((entry) => entry['any-glob-to-any-file']),
      );
      expect(globs.some((glob) => matchesGlob(path, glob))).toBe(true);
    },
  );
});
