// Design 09 §2.6: the shared ESLint flat-config pieces, imported by the root eslint.config.js as
// @cousj/config/eslint. typescript-eslint `strict-type-checked` for packages and tools; apps add
// `recommended-type-checked` and their own rules when they are created (B04, B18). Not named
// eslint.config.js: ESLint 10 would take it as the (empty) config of this folder.
import js from '@eslint/js';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** Files no workspace lints. */
export const ignores = {
  ignores: [
    '**/node_modules/**',
    '**/dist/**',
    '**/build/**',
    '**/coverage/**',
    '**/.expo/**',
    'apps/mobile/android/**',
    'apps/mobile/ios/**',
    'infra/supabase-docker/**',
    'security/reports/**',
    // Design sources (B01b): the canvas boards' generators are design-time scripts, not product code.
    'design/**',
    // Joins linting when B05 builds the tokens package.
    'packages/design-tokens/**',
  ],
};

/** Strict, type-checked rules for Node TypeScript (packages and tools). */
export const nodeStrict = {
  files: ['**/*.ts'],
  extends: [js.configs.recommended, tseslint.configs.strictTypeChecked],
  languageOptions: {
    globals: globals.node,
    parserOptions: { projectService: true },
  },
  rules: {
    '@typescript-eslint/no-explicit-any': 'error',
    '@typescript-eslint/no-non-null-assertion': 'error',
  },
};

/** Plain JavaScript configuration files. */
export const configFiles = {
  files: ['**/*.js', '**/*.mjs'],
  extends: [js.configs.recommended],
  languageOptions: { globals: globals.node },
};
