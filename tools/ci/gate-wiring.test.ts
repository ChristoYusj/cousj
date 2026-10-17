// The merge gate's own wiring (B02a review): ci-ok cannot pass by being skipped, it needs every other
// job, and a change to any file of the gate is labelled security-critical.
import { readFileSync } from 'node:fs';
import { matchesGlob } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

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
