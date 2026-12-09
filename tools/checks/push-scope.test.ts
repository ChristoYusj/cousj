import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { changedFiles, pushScope } from './push-scope.ts';

describe('pushScope (what the pre-push hook checks)', () => {
  it('skips lint, typecheck and the app tests for a documentation-only push', () => {
    expect(pushScope(['README.md', 'docs/design/09.md', 'evidence/steps/b02a/record.md'])).toBe(
      'docs',
    );
    expect(pushScope(['docs/diagram.svg'])).toBe('docs');
    // Data under docs/ is read by tests (campus seed, design tokens): it is not documentation.
    expect(pushScope(['docs/campuses.json'])).toBe('full');
    expect(pushScope(['docs/data-inventory.yaml', 'docs/x.md'])).toBe('full');
    expect(pushScope(['docs/copy/fr.json'])).toBe('full');
  });

  it('runs the affected packages only when only workspace packages changed', () => {
    expect(pushScope(['apps/mobile/src/a.ts', 'docs/x.md'])).toBe('affected');
    expect(pushScope(['packages/schemas/src/a.ts', 'tools/docs/b.ts'])).toBe('affected');
  });

  it('runs everything when a file outside the packages changed', () => {
    expect(pushScope(['pnpm-lock.yaml'])).toBe('full');
    expect(pushScope(['.github/workflows/pr-checks.yml', 'docs/x.md'])).toBe('full');
    expect(pushScope(['package.json', 'apps/mobile/a.ts'])).toBe('full');
    expect(pushScope(['.githooks/pre-push'])).toBe('full');
  });

  it('runs everything when the pushed copy of the scope logic or the gate tests changed', () => {
    expect(pushScope(['tools/checks/push-scope.ts'])).toBe('full');
    expect(pushScope(['tools/ci/gate-wiring.test.ts', 'docs/x.md'])).toBe('full');
    expect(pushScope(['tools/checks/lib/repo.ts', 'apps/mobile/a.ts'])).toBe('full');
    expect(pushScope(['.githooks/commit-msg', 'docs/x.md'])).toBe('full');
    expect(pushScope(['tools/docs/steps.ts'])).toBe('affected');
  });

  it('runs everything when the diff is empty or unknown', () => {
    expect(pushScope([])).toBe('full');
    expect(pushScope([''])).toBe('full');
  });

  it('does not take a lookalike for documentation', () => {
    expect(pushScope(['apps/mobile/docs-viewer.ts', 'notes.mdx'])).toBe('full');
    expect(pushScope(['xdocs/a.ts'])).toBe('full');
  });
});

describe('changedFiles (the real git diff behind the hook)', () => {
  // A git hook runs these tests with GIT_DIR, GIT_INDEX_FILE and the like set for the real repo; the throwaway
  // repos below must not inherit them, or git acts on the real repo instead.
  const saved: Record<string, string | undefined> = {};
  beforeAll(() => {
    for (const key of Object.keys(process.env).filter((k) => k.startsWith('GIT_'))) {
      saved[key] = process.env[key];
      Reflect.deleteProperty(process.env, key);
    }
  });
  afterAll(() => {
    Object.assign(process.env, saved);
  });
  const git = (cwd: string, ...args: string[]): string =>
    execFileSync(
      'git',
      [
        '-c',
        'user.name=t',
        '-c',
        'user.email=t@example.com',
        '-c',
        'commit.gpgsign=false',
        ...args,
      ],
      { cwd, encoding: 'utf8' },
    ).trim();

  it('lists the old path of a rename, so a source file moved into docs is not a docs-only push', () => {
    const dir = mkdtempSync(join(tmpdir(), 'push-scope-'));
    try {
      git(dir, 'init', '-q');
      mkdirSync(join(dir, 'src'));
      writeFileSync(join(dir, 'src', 'a.ts'), 'export const a = 1;\n'.repeat(20));
      git(dir, 'add', '-A');
      git(dir, 'commit', '-q', '-m', 'base');
      const base = git(dir, 'rev-parse', 'HEAD');
      mkdirSync(join(dir, 'docs'));
      git(dir, 'mv', 'src/a.ts', 'docs/a.md');
      git(dir, 'commit', '-q', '-m', 'move');
      const files = changedFiles(base, dir);
      expect(files).toContain('src/a.ts');
      expect(files).toContain('docs/a.md');
      expect(pushScope(files)).toBe('full');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
