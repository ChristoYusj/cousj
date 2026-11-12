// Design 09 §2.6: the shared ESLint flat-config pieces, imported by the root eslint.config.js as
// @cousj/config/eslint. typescript-eslint `strict-type-checked` for packages and tools; for the app,
// `recommended-type-checked` with React's hooks rules (B04b) and the app's own rules (B04a); the console the
// same way, with the console's rules (B18). Not named eslint.config.js: ESLint 10 would take it as the (empty) config of this folder.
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
    // The console's source tree holds no generated output, and Vite bundles whatever src imports, so no
    // folder of it is left out: a src/build/ or src/coverage/ is source (the cross-check's review round 2,
    // B01b). Outside src, apps/console's dist/, build/, coverage/, .expo/ and node_modules/ stay out.
    '!apps/console/src/**',
    'apps/console/src/**/node_modules/**',
  ],
};

/** Strict, type-checked rules for Node TypeScript (packages and tools). */
export const nodeStrict = {
  files: ['**/*.ts'],
  ignores: ['apps/mobile/**', 'apps/console/**'],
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
/** The app's import restrictions (B04a), the console's too (B18); the UI rails below add theirs. */
const APP_IMPORTS = {
  paths: [{ name: '@supabase/supabase-js', message: SUPABASE }],
  patterns: [{ group: ['@supabase/supabase-js/*'], message: SUPABASE }],
};
const NO_SUPABASE = ['error', APP_IMPORTS];

/** Rules (1) and (2), the Supabase imports and the translator's name, shared by the app and the console. */
const sharedSyntax = (visibleProps) => [
  { selector: 'JSXText[value=/\\S/]', message: RAW_TEXT },
  {
    selector: ':matches(JSXElement, JSXFragment) > JSXExpressionContainer > Literal[value=/\\S/]',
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
  { selector: `JSXAttribute[name.name=/${visibleProps}/] > Literal`, message: RAW_TEXT },
  {
    selector: `JSXAttribute[name.name=/${visibleProps}/] > JSXExpressionContainer > :matches(Literal, TemplateLiteral)`,
    message: RAW_TEXT,
  },
  {
    selector: `JSXAttribute[name.name=/${visibleProps}/] > JSXExpressionContainer > ${ASSERTED}`,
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
    selector: "CallExpression[callee.name='require'][arguments.0.value='@supabase/supabase-js']",
    message: SUPABASE,
  },
  // tools/checks/i18n.ts reads t() calls, so the translator keeps its name (review round 1).
  {
    selector:
      ":matches(ObjectPattern > Property[key.name='t'][value.type='Identifier'][value.name!='t'], ObjectPattern > Property[key.name='t'][value.type='AssignmentPattern'][value.left.name!='t'], ImportSpecifier[imported.name='t'][local.name!='t'])",
    message: 'The i18n check reads t() calls (tools/checks/i18n.ts), so name the translator t.',
  },
];

/** The app's syntax restrictions (B04a); the UI rails below add theirs. */
const APP_SYNTAX = sharedSyntax(VISIBLE_PROPS);

export const appRules = {
  files: ['apps/mobile/**/*.{ts,tsx}'],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  rules: {
    'no-console': 'error',
    'no-restricted-imports': NO_SUPABASE,
    'no-restricted-syntax': ['error', ...APP_SYNTAX],
  },
};

const UI_ONLY =
  'Screens use the wrappers of src/ui (`@/ui`), never react-native-paper or the icon set directly (design 07 §4, §5, §11.4).';
const COLOUR =
  'No colour literal outside src/ui and src/theme: take the colour from the theme (useAppTheme), which packages/design-tokens fills (design 07 §3.1).';
// A hex colour (#RGB, #RGBA, #RRGGBB, #RRGGBBAA) or a CSS colour function.
const HEX = '^(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|(?:rgba?|hsla?)\\()';
// A style key that holds a colour: color, backgroundColor, borderStartColor, shadowColor, tintColor…
const IS_COLOUR_KEY = '[key.name=/[cC]olor$/], [key.value=/[cC]olor$/]';
const COLOUR_KEY = `ObjectExpression > Property:matches(${IS_COLOUR_KEY})`;
// A value picked by a conditional or a ?? / || fallback: its direct branches, not a comparison.
const BRANCH = ':matches(ConditionalExpression, LogicalExpression)';
const UI_PACKAGES = ['react-native-paper', '@expo/vector-icons'];

/**
 * The UI rails of design 07 §3.1 and §11.4 (B05b), in every app file under src/ outside src/ui and
 * src/theme: no react-native-paper or @expo/vector-icons import (screens use `@/ui` and AppIcon's semantic
 * names), and no colour literal: any string under a colour style key, and a hex or rgb()/hsl() string
 * anywhere in an object or a JSX prop. In place of eslint-plugin-react-native's `no-color-literals`, which
 * does not support ESLint 10 (the B04a precedent). ESLint replaces a rule's options in a later config, so
 * these repeat the app's own restrictions.
 */
export const appUiRails = {
  files: ['apps/mobile/src/**/*.{ts,tsx}'],
  ignores: ['apps/mobile/src/ui/**', 'apps/mobile/src/theme/**'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [...APP_IMPORTS.paths, ...UI_PACKAGES.map((name) => ({ name, message: UI_ONLY }))],
        patterns: [
          ...APP_IMPORTS.patterns,
          { group: UI_PACKAGES.map((name) => `${name}/*`), message: UI_ONLY },
        ],
      },
    ],
    'no-restricted-syntax': [
      'error',
      ...APP_SYNTAX,
      ...UI_PACKAGES.flatMap((name) => [
        { selector: `ImportExpression[source.value='${name}']`, message: UI_ONLY },
        {
          selector: `CallExpression[callee.name='require'][arguments.0.value='${name}']`,
          message: UI_ONLY,
        },
      ]),
      // One selector, so a literal that is both under a colour key and a hex string is reported once.
      {
        selector: `:matches(${[
          `${COLOUR_KEY} > :matches(Literal, TemplateLiteral)`,
          `${COLOUR_KEY} > ${ASSERTED}`,
          `ObjectExpression > Property > Literal[value=/${HEX}/]`,
          `ObjectExpression > Property > :matches(TSAsExpression, TSSatisfiesExpression) > Literal[value=/${HEX}/]`,
          `ObjectExpression > Property:not(${IS_COLOUR_KEY}) > TemplateLiteral > TemplateElement[value.cooked=/${HEX}/]`,
          `JSXAttribute > Literal[value=/${HEX}/]`,
          `JSXAttribute > JSXExpressionContainer > Literal[value=/${HEX}/]`,
          // A conditional's branch, a ?? / || fallback and a template in a prop (review round 1).
          `${COLOUR_KEY} > ${BRANCH} > :matches(Literal, TemplateLiteral)`,
          `ObjectExpression > Property > ${BRANCH} > Literal[value=/${HEX}/]`,
          `JSXAttribute > JSXExpressionContainer > ${BRANCH} > Literal[value=/${HEX}/]`,
          `JSXAttribute > JSXExpressionContainer > TemplateLiteral > TemplateElement[value.cooked=/${HEX}/]`,
        ].join(', ')})`,
        message: COLOUR,
      },
    ],
  },
};

// Every script file under apps/console/src: its tsconfig sets allowJs and Vite bundles each of these, so a
// .js or .jsx file there must get the console's rules too (security cross-check of Thu 12 Nov 2026, B01b).
const CONSOLE_SRC = 'apps/console/src/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}';
// Every source file of apps/console, wherever it lies: Vite bundles whatever src imports, a helper in a new
// folder, a root module or a build script alike (the cross-check's review round 1, B01b). `ignores` leaves
// out the folders of generated output, dist/, build/, coverage/, .expo/ and node_modules/, but none under
// src/ (review round 2); the root config files and scripts/ pass the console rules, so they keep them.
const CONSOLE_FILES = 'apps/console/**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs}';
// The console's tests and their setup file, in every extension. Not public/: Vite copies it into dist/ as
// it is, so a public/*.test.js file would ship with the lighter rules (review round 2).
const CONSOLE_TESTS = [
  'apps/console/**/*.test.{ts,tsx,mts,cts,js,jsx,mjs,cjs}',
  'apps/console/src/test-setup.ts',
];
const CONSOLE_PUBLIC = 'apps/console/public/**';
// A test file or the test setup, by its import path: `./Shell.test`, `../test-setup.ts`. The slash is
// written \x2f, since a selector's /regex/ ends at the first slash.
const TEST_PATH = '(?:^|\\x2f)(?:[^\\x2f]*\\.test(?:\\.[^\\x2f]*)?|test-setup(?:\\.[^\\x2f]*)?)$';
const TEST_IMPORT =
  'No console file imports a test file: the console rules are lighter in tests (design 06 R-5, R-6).';
const GLOB_IMPORT =
  'No import.meta.glob in the console: a glob can bring a test file, whose rules are lighter, into the bundle; import each module by its path (design 06 R-5, R-6).';
const BUILT_PATH =
  'Import a console module by a plain string path, so the lint can see that it is not a test file (design 06 R-5, R-6).';
// A path the lint can read: a string, or a template literal without expressions.
const PLAIN_PATH = "[type='Literal'], [type='TemplateLiteral'][expressions.length=0]";

/** The console's TypeScript (09 §2.5, §2.6): as the app's, in the browser (B18). */
export const consoleTyped = {
  files: ['apps/console/**/*.{ts,tsx}', CONSOLE_SRC],
  extends: [
    js.configs.recommended,
    tseslint.configs.recommendedTypeChecked,
    reactHooks.configs.flat['recommended-latest'],
  ],
  languageOptions: {
    globals: { ...globals.browser, ...globals.node },
    parserOptions: { projectService: true },
  },
  rules: { '@typescript-eslint/no-non-null-assertion': 'error' },
};

const STORAGE =
  'No token, user id or other personal data in localStorage, IndexedDB or cookies (design 06 R-5).';
const HTML = 'No HTML rendering of data: render it as React text (design 06 R-6).';
const TABLE_WRITE =
  'The console never writes a table: every write is an admin_* RPC through @cousj/api-client (design 06 R-2).';
const LOGICAL_CLASS =
  'Use the logical Tailwind classes (ms-, me-, ps-, pe-, start-, end-, text-start, border-s, rounded-s), so a later right-to-left version is configuration (design 09 §2.6).';
// The web's visible or spoken props (an image's alt text too).
const CONSOLE_PROPS =
  '^(?:aria-label|aria-description|placeholder|title|label|alt|children|defaults)$';
// A physical Tailwind class, with or without variants (`lg:ml-2`, `[&>*]:ml-2`), the important modifier
// (`!ml-2`, review round 2) and a negative sign; the scroll-margin and scroll-padding ones too (round 1).
const PHYSICAL_CLASS =
  '(?:^|\\s)(?:[^\\s:]+:)*!?-?(?:scroll-[mp][lr]|m[lr]|p[lr]|left|right|border-[lr]|rounded-(?:[lr]|[tb][lr])|text-(?:left|right)|float-(?:left|right))(?:-|\\s|$)';
// A member of `document` reached through another object: `window.document`, `window['document']`.
const VIA_DOCUMENT =
  "[object.type='MemberExpression']:matches([object.property.name='document'], [object.property.value='document'])";

/** The console's banned properties: the storage of R-5, the HTML sinks and parsers of R-6. */
const CONSOLE_PROPERTIES = [
  ...['window', 'globalThis', 'self'].flatMap((object) => [
    { object, property: 'localStorage', message: STORAGE },
    { object, property: 'indexedDB', message: STORAGE },
    { object, property: 'cookieStore', message: STORAGE },
  ]),
  { object: 'document', property: 'cookie', message: STORAGE },
  { property: 'innerHTML', message: HTML },
  // The other HTML sinks of the DOM (review round 1).
  { property: 'outerHTML', message: HTML },
  { property: 'insertAdjacentHTML', message: HTML },
  { object: 'document', property: 'write', message: HTML },
  { object: 'document', property: 'writeln', message: HTML },
  // And the sinks and parsers left after round 1 (review round 2).
  { property: 'srcdoc', message: HTML },
  { property: 'setHTMLUnsafe', message: HTML },
  { property: 'createContextualFragment', message: HTML },
  { property: 'parseFromString', message: HTML },
  { property: 'parseHTMLUnsafe', message: HTML },
];

/**
 * The console's rules (09 §2.6 (1) to (3), (5) and (6); 06 R-2, R-5, R-6): those of the app, no write on
 * a table, nothing in the browser's storage, no HTML from data, logical classes, no import of a test file.
 * On every console source file; `consoleTestRules` and `consoleScripts` lift what cannot apply there.
 */
export const consoleRules = {
  files: [CONSOLE_FILES],
  languageOptions: {
    parser: tseslint.parser,
    parserOptions: { ecmaFeatures: { jsx: true } },
  },
  rules: {
    'no-console': 'error',
    'no-restricted-imports': [
      'error',
      {
        paths: APP_IMPORTS.paths,
        patterns: [...APP_IMPORTS.patterns, { regex: TEST_PATH, message: TEST_IMPORT }],
      },
    ],
    'no-restricted-globals': [
      'error',
      { name: 'localStorage', message: STORAGE },
      { name: 'indexedDB', message: STORAGE },
      { name: 'cookieStore', message: STORAGE },
    ],
    'no-restricted-properties': ['error', ...CONSOLE_PROPERTIES],
    'no-restricted-syntax': [
      'error',
      ...sharedSyntax(CONSOLE_PROPS),
      { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: HTML },
      { selector: 'JSXAttribute[name.name=/^srcdoc$/i]', message: HTML },
      // document.cookie and document.write through window, globalThis or self, the names written plain or
      // computed (review rounds 1 and 2).
      {
        selector: `MemberExpression:matches([property.name='cookie'], [property.value='cookie'])${VIA_DOCUMENT}`,
        message: STORAGE,
      },
      {
        selector: `MemberExpression:matches([property.name=/^(?:write|writeln)$/], [property.value=/^(?:write|writeln)$/])${VIA_DOCUMENT}`,
        message: HTML,
      },
      {
        selector:
          "CallExpression[callee.property.name=/^(?:insert|update|delete|upsert)$/] > MemberExpression.callee CallExpression[callee.property.name='from']",
        message: TABLE_WRITE,
      },
      {
        selector: `JSXAttribute[name.name='className'] Literal[value=/${PHYSICAL_CLASS}/]`,
        message: LOGICAL_CLASS,
      },
      {
        selector: `JSXAttribute[name.name='className'] TemplateElement[value.raw=/${PHYSICAL_CLASS}/]`,
        message: LOGICAL_CLASS,
      },
      // A test file reached by import() or require(), which no-restricted-imports does not see: the path
      // written as a string or as a template without expressions (review round 2).
      { selector: `ImportExpression[source.value=/${TEST_PATH}/]`, message: TEST_IMPORT },
      {
        selector: `ImportExpression > TemplateLiteral.source[expressions.length=0] > TemplateElement[value.cooked=/${TEST_PATH}/]`,
        message: TEST_IMPORT,
      },
      {
        selector: `CallExpression[callee.name='require'][arguments.0.value=/${TEST_PATH}/]`,
        message: TEST_IMPORT,
      },
      {
        selector: `CallExpression[callee.name='require'] > TemplateLiteral.arguments:first-child[expressions.length=0] > TemplateElement[value.cooked=/${TEST_PATH}/]`,
        message: TEST_IMPORT,
      },
      // A path built at run time, which the lint cannot read, and import.meta.glob, which reads many files
      // (review round 2). No console file uses either.
      {
        selector: `ImportExpression:not(:has(> .source:matches(${PLAIN_PATH})))`,
        message: BUILT_PATH,
      },
      {
        selector: `CallExpression[callee.name='require']:not(:has(> .arguments:first-child:matches(${PLAIN_PATH})))`,
        message: BUILT_PATH,
      },
      {
        selector: "MemberExpression[object.type='MetaProperty'][property.name=/^glob/]",
        message: GLOB_IMPORT,
      },
    ],
  },
};

/**
 * The console's tests keep every console rule but two, which cannot apply to them: a test reads
 * localStorage, its length and document.cookie to prove R-5 (Shell.test.tsx), and resets jsdom's DOM with
 * innerHTML (nonce.test.ts). So the storage bans of R-5 and innerHTML are lifted; R-2, the other HTML sinks
 * of R-6, the i18n, logical-style and console-output rules stay, and no console file imports a test.
 */
export const consoleTestRules = {
  files: CONSOLE_TESTS,
  ignores: [CONSOLE_PUBLIC],
  rules: {
    'no-restricted-globals': 'off',
    'no-restricted-properties': [
      'error',
      ...CONSOLE_PROPERTIES.filter(
        (entry) => entry.message !== STORAGE && entry.property !== 'innerHTML',
      ),
    ],
  },
};

/**
 * The console's build scripts (scripts/*.mjs) print the build log, so no-console cannot apply to them; every
 * other console rule does. They run in Node and read dist/ with node:fs, so the browser bundle never holds
 * them.
 */
export const consoleScripts = {
  files: ['apps/console/scripts/*.mjs'],
  rules: { 'no-console': 'off' },
};

/** Plain JavaScript configuration files. */
export const configFiles = {
  files: ['**/*.js', '**/*.mjs'],
  extends: [js.configs.recommended],
  languageOptions: { globals: globals.node },
};
