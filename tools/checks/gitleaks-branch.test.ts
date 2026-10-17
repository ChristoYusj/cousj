import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { gitleaksArgs, ignoreFiles } from './gitleaks-branch.ts';

const repoFile = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../../${path}`, import.meta.url)), 'utf8');

describe('gitleaksArgs (design 08 §22.3: the allowlist is the config only)', () => {
  it('scans the branch range with merge diffs and ignores inline gitleaks:allow comments', () => {
    const args = gitleaksArgs('abc123', 'def456');
    expect(args).toContain('--log-opts=-m abc123..def456');
    expect(args).toContain('--ignore-gitleaks-allow');
    expect(args).toContain('--config=security/gitleaks.toml');
    expect(args).toContain('--redact');
  });
});

describe('ignoreFiles', () => {
  it('finds a .gitleaksignore anywhere, which would silence findings outside the config', () => {
    expect(
      ignoreFiles([
        'README.md',
        '.gitleaksignore',
        'apps/x/.gitleaksignore',
        'a.gitleaksignore.md',
      ]),
    ).toEqual(['.gitleaksignore', 'apps/x/.gitleaksignore']);
  });
});

describe('the gitleaks wiring (B02a review)', () => {
  it('CI scans the PR range through this script', () => {
    expect(repoFile('.github/workflows/pr-checks.yml')).toContain(
      'node tools/checks/gitleaks-branch.ts "$BASE_SHA" "$HEAD_SHA"',
    );
  });

  it('the pre-commit hook ignores inline allow comments and refuses a .gitleaksignore', () => {
    const hook = repoFile('.githooks/pre-commit');
    expect(hook).toContain('--ignore-gitleaks-allow');
    expect(hook).toContain('.gitleaksignore');
  });

  it('the pre-commit hook also refuses a git-ignored .gitleaksignore, which gitleaks still reads', () => {
    expect(repoFile('.githooks/pre-commit')).toContain('[ -e .gitleaksignore ]');
  });

  it('pnpm verify exists and runs the CI checks, the branch gitleaks and the tests', () => {
    const scripts = (JSON.parse(repoFile('package.json')) as { scripts: Record<string, string> })
      .scripts;
    const verify = scripts['verify'] ?? '';
    for (const step of [
      'pnpm lint',
      'pnpm format:check',
      'pnpm typecheck',
      'pnpm docs:check',
      'pnpm env:check',
      'pnpm profile-guard',
      'node tools/checks/no-skipped-tests.ts',
      'node tools/checks/gitleaks-branch.ts',
      'pnpm test',
    ]) {
      expect(verify, step).toContain(step);
    }
  });
});
