// Design 09 §2.6: the shared ESLint flat-config pieces, imported by the root eslint.config.js as
// @cousj/config/eslint. typescript-eslint `strict-type-checked` for packages and tools; for the app,
// `recommended-type-checked` with React's hooks rules (B04b) and the app's own rules (B04a); the console's
// come with it (B18). Not named eslint.config.js: ESLint 10 would take it as the (empty) config of this folder.
import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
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
  ignores: ['apps/mobile/**'],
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

/** The app's TypeScript (09 §2.6): `recommended-type-checked` and React's hooks rules (B04b). */
export const appTyped = {
  files: ['apps/mobile/**/*.{ts,tsx}'],
  extends: [
    js.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    reactHooks.configs.flat['recommended-latest'],
  ],
  languageOptions: {
    globals: { ...globals.node, ...globals.jest },
    parserOptions: { projectService: true },
  },
  rules: { '@typescript-eslint/no-non-null-assertion': 'error' },
};

const RAW_TEXT =
  'Every visible string is an i18n key: use t() with a key of packages/i18n/en.json (design 05 §13.2, 09 §2.6).';
const LOGICAL =
  'Use the logical *Start / *End style keys and textAlign "auto", so a later right-to-left version is configuration (design 09 §2.6).';
const SUPABASE = 'Only @cousj/api-client talks to Supabase (design 09 §2.6).';
// Props a person sees or hears; the rest (testID, a route name) may hold plain strings.
const VISIBLE_PROPS =
  '^(?:accessibilityLabel|accessibilityHint|aria-label|placeholder|title|label|children|defaults)$';
const PHYSICAL =
  '^(?:marginLeft|marginRight|paddingLeft|paddingRight|left|right|borderLeft\\w*|borderRight\\w*|border(?:Top|Bottom)(?:Left|Right)Radius)$';
const TEXT_ALIGN =
  "ObjectExpression > Property:matches([key.name='textAlign'], [key.value='textAlign'])";
const SIDE = '^(?:left|right)$';
// A literal as it is, or under `as const` / `satisfies` (review round 1).
const ASSERTED =
  ':matches(TSAsExpression, TSSatisfiesExpression) > :matches(Literal, TemplateLiteral)';

/**
 * The app's rules of design 09 §2.6 (B04a): (1) no physical direction style keys, (2) no literal text
 * in JSX, in place of `react/jsx-no-literals` (eslint-plugin-react 7.37.5 accepts ESLint up to ^9.7, not
 * 10), (3) `@supabase/supabase-js` only inside `@cousj/api-client`, (5) no `console`. (4) and (6) wait
 * for the code they guard: the server-only packages and the console.
 */
export const appRules = {
  files: ['apps/mobile/**/*.{ts,tsx}'],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  rules: {
    'no-console': 'error',
    'no-restricted-imports': [
      'error',
      {
        paths: [{ name: '@supabase/supabase-js', message: SUPABASE }],
        patterns: [{ group: ['@supabase/supabase-js/*'], message: SUPABASE }],
      },
    ],
    'no-restricted-syntax': [
      'error',
      { selector: 'JSXText[value=/\\S/]', message: RAW_TEXT },
      {
        selector:
          ':matches(JSXElement, JSXFragment) > JSXExpressionContainer > Literal[value=/\\S/]',
        message: RAW_TEXT,
      },
      {
        selector: ':matches(JSXElement, JSXFragment) > JSXExpressionContainer > TemplateLiteral',
        message: RAW_TEXT,
      },
      {
        selector: `:matches(JSXElement, JSXFragment) > JSXExpressionContainer > ${ASSERTED}`,
        message: RAW_TEXT,
      },
      { selector: `JSXAttribute[name.name=/${VISIBLE_PROPS}/] > Literal`, message: RAW_TEXT },
      {
        selector: `JSXAttribute[name.name=/${VISIBLE_PROPS}/] > JSXExpressionContainer > :matches(Literal, TemplateLiteral)`,
        message: RAW_TEXT,
      },
      {
        selector: `JSXAttribute[name.name=/${VISIBLE_PROPS}/] > JSXExpressionContainer > ${ASSERTED}`,
        message: RAW_TEXT,
      },
      // Object literals only: a destructured { left, right } is no style (review round 1).
      { selector: `ObjectExpression > Property[key.name=/${PHYSICAL}/]`, message: LOGICAL },
      { selector: `ObjectExpression > Property[key.value=/${PHYSICAL}/]`, message: LOGICAL },
      // textAlign's value itself: as written, asserted, a conditional's branch or a template; not a
      // literal elsewhere in the expression, such as a comparison (review round 2).
      { selector: `${TEXT_ALIGN} > Literal[value=/${SIDE}/]`, message: LOGICAL },
      {
        selector: `${TEXT_ALIGN} > :matches(TSAsExpression, TSSatisfiesExpression, ConditionalExpression) > Literal[value=/${SIDE}/]`,
        message: LOGICAL,
      },
      {
        selector: `${TEXT_ALIGN} > TemplateLiteral > TemplateElement[value.cooked=/${SIDE}/]`,
        message: LOGICAL,
      },
      { selector: "ImportExpression[source.value='@supabase/supabase-js']", message: SUPABASE },
      {
        selector:
          "CallExpression[callee.name='require'][arguments.0.value='@supabase/supabase-js']",
        message: SUPABASE,
      },
      // tools/checks/i18n.ts reads t() calls, so the translator keeps its name (review round 1).
      {
        selector:
          ":matches(ObjectPattern > Property[key.name='t'][value.type='Identifier'][value.name!='t'], ObjectPattern > Property[key.name='t'][value.type='AssignmentPattern'][value.left.name!='t'], ImportSpecifier[imported.name='t'][local.name!='t'])",
        message: 'The i18n check reads t() calls (tools/checks/i18n.ts), so name the translator t.',
      },
    ],
  },
};

/** Plain JavaScript configuration files. */
export const configFiles = {
  files: ['**/*.js', '**/*.mjs'],
  extends: [js.configs.recommended],
  languageOptions: { globals: globals.node },
};
