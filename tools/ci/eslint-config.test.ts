// ESLint 10 looks up a config file from each linted file's own folder. A shared module named
// eslint.config.js once made the files next to it lint with an empty config, and lint still passed (the
// ESLint 10 upgrade, #16). Every kind of file must get the repository's rules.
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../checks/lib/repo.ts';

describe('the ESLint config each file gets (design 09 §2.6)', () => {
  const eslint = new ESLint({ cwd: repoRoot });

  it.each([
    'eslint.config.js',
    'packages/config/eslint.js',
    'packages/config/prettier.config.js',
    'tools/checks/licences.ts',
  ])('%s gets the shared rules', async (path) => {
    const config = (await eslint.calculateConfigForFile(path)) as {
      rules?: Record<string, unknown>;
    };
    expect(Object.keys(config.rules ?? {}).length).toBeGreaterThan(10);
  });
});

describe('the type-checked rules (review: Codex)', () => {
  it('reach a TypeScript file of tools/', async () => {
    const config = (await new ESLint({ cwd: repoRoot }).calculateConfigForFile(
      'tools/checks/licences.ts',
    )) as { rules?: Record<string, unknown> };
    expect(Object.keys(config.rules ?? {})).toEqual(
      expect.arrayContaining([
        '@typescript-eslint/no-floating-promises',
        '@typescript-eslint/no-explicit-any',
      ]),
    );
  });
});
