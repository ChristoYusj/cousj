// ESLint 10 looks up a config file from each linted file's own folder. A shared module named
// eslint.config.js once made the files next to it lint with an empty config, and lint still passed (the
// ESLint 10 upgrade, #16). Every kind of file must get the repository's rules.
import { ESLint } from 'eslint';
import { beforeAll, describe, expect, it } from 'vitest';
import tseslint from 'typescript-eslint';
import { repoRoot } from '../checks/lib/repo.ts';

// The fixtures below are virtual files, which the type checker cannot open. They test the app's syntax
// rules (B04a), so type-aware linting is off for them; the app's real files are type-checked (B04b).
function fixtureEslint(): ESLint {
  return new ESLint({
    cwd: repoRoot,
    overrideConfig: {
      files: ['apps/mobile/src/app/fixture.tsx'],
      ...tseslint.configs.disableTypeChecked,
    },
  });
}

// B01b (#100): the first lint of a TSX file loads the TypeScript parser and every plugin and rule, and
// took up to 4.5 s under load in "refuses raw JSX text" (5 s limit), whichever test came first. That cold
// load now happens once, here, with its own limit, so every test below starts with them loaded. It asserts
// nothing; the tests are unchanged.
beforeAll(async () => {
  await fixtureEslint().lintText('const n: number = 1;\n', {
    filePath: 'apps/mobile/src/app/fixture.tsx',
  });
}, 60_000);

// These tests build the config of each kind of file; they do not lint. The cold load of the plugins and
// the parser (about 13 s on the Windows PC since the app's packages arrived, B04b) now falls in the
// beforeAll above (B01b), but one config still took up to 4 s under load (licences.ts), so this describe
// keeps its longer timeout; the assertions are unchanged.
describe('the ESLint config each file gets (design 09 §2.6)', { timeout: 60_000 }, () => {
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

describe('the app rules (design 09 §2.6; B04a)', () => {
  const eslint = fixtureEslint();
  const APP_RULES = new Set(['no-restricted-syntax', 'no-restricted-imports', 'no-console']);

  async function appFindings(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: 'apps/mobile/src/app/fixture.tsx' });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => APP_RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each([
    ['raw JSX text', 'const a = <Text>Offer a ride</Text>;'],
    ['a string child', "const a = <Text>{'Offer a ride'}</Text>;"],
    ['a template child', 'const a = <Text>{`Offer a ride`}</Text>;'],
    ['a fragment child', 'const a = <>Offer a ride</>;'],
    ['an accessible name', 'const a = <Pressable accessibilityLabel="Close" />;'],
    ['a placeholder', "const a = <TextInput placeholder={'Search'} />;"],
  ])('refuses %s: every visible string is an i18n key', async (_kind, code) => {
    const found = await appFindings(`const n: number = 1;\n${code}`);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/i18n key/);
  });

  it.each([
    ['marginLeft', 'const s = { marginLeft: 8 };'],
    ['paddingRight', "const s = { 'paddingRight': 8 };"],
    ['left', 'const s = { position: "absolute", left: 0 };'],
    ['borderLeftWidth', 'const s = { borderLeftWidth: 1 };'],
    ['borderTopRightRadius', 'const s = { borderTopRightRadius: 4 };'],
    ['textAlign right', "const s = { textAlign: 'right' };"],
  ])('refuses the physical style %s: logical Start/End keys only', async (_kind, code) => {
    const found = await appFindings(code);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatch(/right-to-left/);
  });

  it('refuses console output and @supabase/supabase-js in app code', async () => {
    const found = await appFindings(
      "import { createClient } from '@supabase/supabase-js';\nconsole.log(createClient);",
    );
    expect(found).toHaveLength(2);
    expect(found.join('\n')).toMatch(/@cousj\/api-client/);
  });

  it('accepts keys, logical styles and layout whitespace', async () => {
    expect(
      await appFindings(
        [
          'const s = { marginStart: 8, paddingEnd: 4, start: 0, textAlign: "center" as const };',
          'const a = (',
          '  <View style={s} testID="trip-card">',
          "    <Text accessibilityLabel={t('trip.card.a11y')}>{t('home.offerRide')}</Text>{' '}",
          '    <Text>{count}</Text>',
          '  </View>',
          ');',
        ].join('\n'),
      ),
    ).toEqual([]);
  });
});

describe('the app rules, review round 1 (Codex)', () => {
  const eslint = fixtureEslint();

  async function findings(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: 'apps/mobile/src/app/fixture.tsx' });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) =>
        ['no-restricted-syntax', 'no-restricted-imports'].includes(message.ruleId ?? ''),
      )
      .map((message) => message.message);
  }

  it.each([
    ['a string child with as const', "const a = <Text>{'Offer a ride' as const}</Text>;"],
    ['a visible prop with as const', "const a = <TextInput placeholder={'Search' as const} />;"],
    ['a children prop', 'const a = <Text children="Offer a ride" />;'],
    ['Trans defaults', 'const a = <Trans defaults="Offer a ride" />;'],
  ])('refuses %s (finding 8)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/i18n key/)]);
  });

  it.each([
    ['a string key', "const s = { 'textAlign': 'right' };"],
    ['as const', "const s = { textAlign: 'right' as const };"],
    ['a template', 'const s = { textAlign: `left` };'],
  ])('refuses textAlign left or right written as %s (finding 10)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/right-to-left/)]);
  });

  it('accepts destructured left and right, which are no style keys (finding 9)', async () => {
    expect(
      await findings(
        'const { left, right } = insets;\nconst s = { paddingStart: left, paddingEnd: right };',
      ),
    ).toEqual([]);
  });

  it.each([
    ['a dynamic import', "const m = await import('@supabase/supabase-js');"],
    ['require', "const m = require('@supabase/supabase-js');"],
    ['a subpath', "import { x } from '@supabase/supabase-js/dist/module/index.js';"],
  ])('refuses @supabase/supabase-js through %s (finding 12)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/@cousj\/api-client/)]);
  });

  it('refuses a translator renamed away from t, which the key check could not read (finding 2)', async () => {
    expect(await findings('const { t: translate } = useTranslation();')).toEqual([
      expect.stringMatching(/name the translator t/),
    ]);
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

describe('the app rules, review round 2 (Codex)', () => {
  const eslint = fixtureEslint();

  async function syntaxFindings(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: 'apps/mobile/src/app/fixture.tsx' });
    return (result?.messages ?? [])
      .filter((message) => message.fatal === true || message.ruleId === 'no-restricted-syntax')
      .map((message) => message.message);
  }

  it('refuses a renamed translator with a default value (finding 1)', async () => {
    expect(
      await syntaxFindings('const { t: translate = (key: string) => key } = useTranslation();'),
    ).toEqual([expect.stringMatching(/name the translator t/)]);
  });

  it('accepts a textAlign whose value is never left or right (finding 3)', async () => {
    expect(
      await syntaxFindings("const s = { textAlign: direction === 'right' ? 'auto' : 'center' };"),
    ).toEqual([]);
  });

  it('still refuses a textAlign that can be left or right', async () => {
    expect(await syntaxFindings("const s = { textAlign: isRTL ? 'left' : 'center' };")).toEqual([
      expect.stringMatching(/right-to-left/),
    ]);
  });
});

describe('the app with its code (B04b)', () => {
  it.each([
    'apps/mobile/src/features/settings/screens/AboutScreen.tsx',
    'apps/mobile/src/app/_layout.tsx',
    'apps/mobile/src/lib/env.ts',
  ])('%s gets the type-checked, React hooks and app rules', async (path) => {
    const config = (await new ESLint({ cwd: repoRoot }).calculateConfigForFile(path)) as {
      rules?: Record<string, unknown>;
    };
    expect(Object.keys(config.rules ?? {})).toEqual(
      expect.arrayContaining([
        '@typescript-eslint/no-floating-promises',
        'react-hooks/rules-of-hooks',
        'no-restricted-syntax',
      ]),
    );
  });
});

describe('the tokens package, linted since B05a built it (design 09 §2.6)', () => {
  const STRICT_RULES = [
    '@typescript-eslint/no-floating-promises',
    '@typescript-eslint/no-explicit-any',
    '@typescript-eslint/no-non-null-assertion',
  ];

  // The strict rules that are not on as errors for a file.
  async function strictRulesOff(eslint: ESLint, path: string): Promise<string[]> {
    const config = (await eslint.calculateConfigForFile(path)) as
      { rules?: Record<string, unknown[]> } | undefined;
    // A computed config holds each rule as [severity, ...options]; 2 is "error".
    return STRICT_RULES.filter((rule) => {
      const severity = config?.rules?.[rule]?.[0];
      return severity !== 2 && severity !== 'error';
    });
  }

  // A rule switched off is still a key of the computed config (disableTypeChecked lists every
  // type-checked rule as off), so being listed is not being on (review round 1 of B05a).
  it.each([
    'packages/design-tokens/scripts/build.ts',
    'packages/design-tokens/scripts/contrast.test.ts',
  ])('%s has each strict rule on as an error', async (path) => {
    expect(await strictRulesOff(new ESLint({ cwd: repoRoot }), path)).toEqual([]);
  });

  it('a rule that is listed but switched off does not count as on', async () => {
    const off = new ESLint({
      cwd: repoRoot,
      overrideConfig: {
        files: ['packages/design-tokens/**'],
        rules: Object.fromEntries(STRICT_RULES.map((rule) => [rule, 'off'])),
      },
    });
    expect(await strictRulesOff(off, 'packages/design-tokens/scripts/build.ts')).toEqual(
      STRICT_RULES,
    );
  });

  it.each([
    'packages/design-tokens/scripts/build.ts',
    'packages/design-tokens/scripts/contrast.test.ts',
  ])('%s gets the strict, type-checked rules', async (path) => {
    const config = (await new ESLint({ cwd: repoRoot }).calculateConfigForFile(path)) as
      { rules?: Record<string, unknown> } | undefined;
    expect(Object.keys(config?.rules ?? {})).toEqual(
      expect.arrayContaining([
        '@typescript-eslint/no-floating-promises',
        '@typescript-eslint/no-explicit-any',
        '@typescript-eslint/no-non-null-assertion',
      ]),
    );
  });

  it('leaves the generated dist/ out, like every dist/', async () => {
    const eslint = new ESLint({ cwd: repoRoot });
    expect(await eslint.isPathIgnored('packages/design-tokens/dist/tokens.ts')).toBe(true);
  });
});

// Design 09 §2.6 rule (6) and 06 R-2, R-5, R-6 arrive with the console (B18): it never writes a table, keeps
// nothing in the browser's storage and renders no HTML from data. The virtual fixture is not type-checked.
describe('the console rules (design 06 R-2, R-5, R-6; 09 §2.6; B18)', () => {
  const FIXTURE = 'apps/console/src/fixture.tsx';
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: [FIXTURE], ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set([
    'no-restricted-syntax',
    'no-restricted-imports',
    'no-restricted-globals',
    'no-restricted-properties',
    'no-console',
  ]);

  async function findings(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: FIXTURE });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each([
    ['an insert', "void supabase.from('reports').insert({ id: 1 });"],
    ['an update', "void supabase.from('profiles').update({ x: 1 }).eq('id', 1);"],
    ['a delete', "void supabase.from('trips').delete().eq('id', 1);"],
    ['an upsert', "void client.from('blocks').upsert([]);"],
  ])('refuses %s on a table: every write is an admin_* RPC (R-2)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/admin_\* RPC/)]);
  });

  it.each([
    ['localStorage', "localStorage.setItem('k', 'v');"],
    ['window.localStorage', "window.localStorage.getItem('k');"],
    ['indexedDB', "indexedDB.open('db');"],
    ['window.indexedDB', "window.indexedDB.open('db');"],
    ['document.cookie', "document.cookie = 'k=v';"],
  ])('refuses %s: no token or personal data in the browser (R-5)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/R-5/)]);
  });

  it.each([
    ['dangerouslySetInnerHTML', 'const a = <div dangerouslySetInnerHTML={{ __html: x }} />;'],
    ['innerHTML', 'element.innerHTML = x;'],
  ])('refuses %s: no HTML rendering of data (R-6)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/R-6/)]);
  });

  it.each([
    ['raw JSX text', 'const a = <h1>Reports</h1>;'],
    ['an aria-label', 'const a = <button aria-label="Close" />;'],
    ['an alt text', 'const a = <img alt="USJ logo" src={logo} />;'],
  ])('refuses %s: every visible string is an i18n key', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/i18n key/)]);
  });

  it.each([
    ['ml-2', 'const a = <div className="flex ml-2" />;'],
    ['pr-4', "const a = <div className={'pr-4'} />;"],
    ['text-left', 'const a = <div className="text-left" />;'],
    ['border-l', 'const a = <div className="border-l border-border" />;'],
    ['marginLeft', 'const s = { marginLeft: 8 };'],
  ])('refuses the physical %s: logical start/end only', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/right-to-left/)]);
  });

  // B18b carried line (scaffold gap 5): a class string in cva(...), cn(...) or a class constant.
  it.each([
    ['a cva base', "const v = cva('flex ml-2');"],
    [
      'a cva variant value',
      "const v = cva('flex', { variants: { size: { sm: 'pr-4 text-sm' } } });",
    ],
    [
      'a cva compound class',
      "const v = cva('flex', { compoundVariants: [{ size: 'sm', class: 'border-l' }] });",
    ],
    ['a cn argument', "const c = cn('flex', 'text-left');"],
    ['a cn argument behind a variant and !', "const c = cn('lg:!ml-2');"],
    ['a clsx key', "const c = clsx({ 'ml-2': open });"],
    ['a twMerge template', 'const c = twMerge(`pl-4 ${x}`);'],
    ['a class constant', "const baseClasses = 'rounded-l border';"],
    ['a class constant in a template', 'const rowClass = `flex pr-2`;'],
    ['a className property', "const p = { className: 'mr-2' };"],
  ])('refuses the physical class in %s: logical start/end only', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/right-to-left/)]);
  });

  it('reports a class constant that holds a cva or cn call once, not twice', async () => {
    expect(await findings("const buttonClasses = cva('flex ml-2');")).toHaveLength(1);
    expect(await findings("const rowClass = cn('flex', 'pr-2');")).toHaveLength(1);
    expect(await findings("const p = { className: cn('mr-2') };")).toHaveLength(1);
  });

  it('accepts logical classes in cva, cn and class constants, and words that are not classes', async () => {
    expect(
      await findings(
        [
          "const v = cva('flex ms-2 pe-4', { variants: { align: { start: 'text-start', end: 'text-end' } }, defaultVariants: { align: 'left' } });",
          "const c = cn('ms-2', open && 'pe-4', { 'border-s': flag });",
          "const baseClasses = 'rounded-s border-e';",
          "const textAlign = 'left';",
          'const c = twMerge(`ps-4 ${x}`);',
          "const p = { className: 'me-2' };",
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it('refuses console output and @supabase/supabase-js', async () => {
    const found = await findings(
      "import { createClient } from '@supabase/supabase-js';\nconsole.log(createClient);",
    );
    expect(found).toHaveLength(2);
    expect(found.join('\n')).toMatch(/@cousj\/api-client/);
  });

  it('accepts keys, logical classes, RPC calls and the other uses of from, delete and storage words', async () => {
    expect(
      await findings(
        [
          "const a = <nav aria-label={t('console.shell.navigation')} className=\"ms-2 ps-4 text-start border-e\">{t('console.shell.menu')}</nav>;",
          'void api.admin.listReports();',
          'const list = Array.from(items);',
          'cache.delete(key);',
          'const s = { marginInlineStart: 8 };',
        ].join('\n'),
      ),
    ).toEqual([]);
  });

  it.each(['apps/console/src/main.tsx', 'apps/console/src/config.ts'])(
    '%s gets the type-checked, React hooks and console rules',
    async (path) => {
      const config = (await new ESLint({ cwd: repoRoot }).calculateConfigForFile(path)) as {
        rules?: Record<string, unknown>;
      };
      expect(Object.keys(config.rules ?? {})).toEqual(
        expect.arrayContaining([
          '@typescript-eslint/no-floating-promises',
          'react-hooks/rules-of-hooks',
          'no-restricted-syntax',
          'no-restricted-properties',
        ]),
      );
    },
  );
});

// Review round 1 of B18: the other HTML sinks, the other ways to a cookie, and physical classes behind an
// arbitrary variant or in the scroll utilities, which the first rules let through.
describe('the console rules, review round 1 (B18)', () => {
  const FIXTURE = 'apps/console/src/fixture.tsx';
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: [FIXTURE], ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set([
    'no-restricted-syntax',
    'no-restricted-imports',
    'no-restricted-globals',
    'no-restricted-properties',
    'no-console',
  ]);

  async function findings(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: FIXTURE });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each([
    ['outerHTML', 'el.outerHTML = x;'],
    ['insertAdjacentHTML', "el.insertAdjacentHTML('beforeend', x);"],
    ['document.write', 'document.write(x);'],
    ['document.writeln', 'document.writeln(x);'],
    ['srcDoc', 'const a = <iframe srcDoc={x} />;'],
  ])('refuses %s: no HTML rendering of data (R-6, finding 2)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/R-6/)]);
  });

  it.each([
    ['window.document.cookie', "window.document.cookie = 'k=v';"],
    ['cookieStore', "void cookieStore.set('k', 'v');"],
    ['window.cookieStore', "void window.cookieStore.set('k', 'v');"],
  ])(
    'refuses %s: no token or personal data in the browser (R-5, finding 3)',
    async (_kind, code) => {
      expect(await findings(code)).toEqual([expect.stringMatching(/R-5/)]);
    },
  );

  it.each([
    ['[&>*]:ml-2', 'const a = <div className="[&>*]:ml-2" />;'],
    ['group-[.open]:pl-4', 'const a = <div className="group-[.open]:pl-4" />;'],
    ['scroll-ml-2', 'const a = <div className="scroll-ml-2" />;'],
    ['scroll-pr-4', 'const a = <div className="scroll-pr-4" />;'],
  ])('refuses the physical %s: logical start/end only (finding 6)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/right-to-left/)]);
  });

  it('accepts their logical forms and the other uses of cookie and write', async () => {
    expect(
      await findings(
        [
          'const a = <div className="[&>*]:ms-2 group-[.open]:ps-4 scroll-ms-2 scroll-pe-4" />;',
          'const jar = { cookie: 1 };',
          'void jar.cookie;',
          'stream.write(chunk);',
          "const b = <iframe src={url} title={t('console.shell.menu')} />;",
        ].join('\n'),
      ),
    ).toEqual([]);
  });
});

// Review round 2 of B18: the HTML sinks left after round 1, the leading important modifier, and
// document.cookie written with a computed name.
describe('the console rules, review round 2 (B18)', () => {
  const FIXTURE = 'apps/console/src/fixture.tsx';
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: [FIXTURE], ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set([
    'no-restricted-syntax',
    'no-restricted-imports',
    'no-restricted-globals',
    'no-restricted-properties',
    'no-console',
  ]);

  async function findings(code: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath: FIXTURE });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each([
    ['window.document.write', 'window.document.write(x);'],
    ['globalThis.document.writeln', 'globalThis.document.writeln(x);'],
    ['the srcdoc property', 'frame.srcdoc = x;'],
    ['setHTMLUnsafe', 'el.setHTMLUnsafe(x);'],
    ['createContextualFragment', 'range.createContextualFragment(x);'],
    ['DOMParser', "new DOMParser().parseFromString(x, 'text/html');"],
    ['parseHTMLUnsafe', 'Document.parseHTMLUnsafe(x);'],
  ])('refuses %s: no HTML rendering of data (R-6, finding 1)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/R-6/)]);
  });

  it.each([
    ['!ml-2', 'const a = <div className="!ml-2" />;'],
    ['lg:!pr-4', 'const a = <div className="lg:!pr-4" />;'],
  ])('refuses the physical %s behind the important modifier (finding 2)', async (_kind, code) => {
    expect(await findings(code)).toEqual([expect.stringMatching(/right-to-left/)]);
  });

  it.each([
    ["window['document'].cookie", "window['document'].cookie = 'k=v';"],
    ["window.document['cookie']", "window.document['cookie'] = 'k=v';"],
  ])(
    'refuses %s: no token or personal data in the browser (R-5, finding 3)',
    async (_kind, code) => {
      expect(await findings(code)).toEqual([expect.stringMatching(/R-5/)]);
    },
  );

  it('accepts the logical important class and other parsers and documents', async () => {
    expect(
      await findings(
        [
          'const a = <div className="!ms-2 lg:!pe-4" />;',
          'const n = Number.parseFloat(x);',
          'const d = { document: 1 };',
          'void d.document;',
        ].join('\n'),
      ),
    ).toEqual([]);
  });
});

// The UI rails of design 07 §3.1 and §5 (B05b): Paper and the icon set only through src/ui and src/theme,
// and no colour literal in a style outside them, as no-restricted-imports and no-restricted-syntax
// (eslint-plugin-react-native does not support ESLint 10; the B04a precedent).
describe('the UI rails (07 §3.1, §5, §11.4; B05b)', () => {
  const FEATURE = 'apps/mobile/src/features/fixture.tsx';
  const INSIDE = ['apps/mobile/src/ui/fixture.tsx', 'apps/mobile/src/theme/fixture.tsx'];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: [FEATURE, ...INSIDE], ...tseslint.configs.disableTypeChecked },
  });

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) =>
        ['no-restricted-syntax', 'no-restricted-imports'].includes(message.ruleId ?? ''),
      )
      .map((message) => message.message);
  }

  const PAPER = [
    ['an import', "import { Button } from 'react-native-paper';"],
    ['a subpath', "import Button from 'react-native-paper/src/components/Button/Button';"],
    ['a dynamic import', "const m = await import('react-native-paper');"],
    ['require', "const m = require('react-native-paper');"],
    ['the icon set', "import Icons from '@expo/vector-icons/MaterialCommunityIcons';"],
  ] as const;

  it.each(PAPER)(
    'refuses Paper or the icon set through %s in a feature file',
    async (_kind, code) => {
      expect(await findings(code, FEATURE)).toEqual([expect.stringMatching(/@\/ui|src\/ui/)]);
    },
  );

  const COLOURS = [
    ['a hex colour', "const s = { color: '#232C69' };"],
    ['a short hex in another key', "const s = { tint: '#FFF' };"],
    ['a hex with alpha', "const s = { shadowColor: '#111A5524' };"],
    ['an rgb() colour', "const s = { backgroundColor: 'rgb(35, 44, 105)' };"],
    ['a named colour', "const s = { borderColor: 'white' };"],
    ['a template colour', 'const s = { color: `#232C69` };'],
    ['an asserted colour', "const s = { color: '#232C69' as const };"],
    ['a colour prop', 'const a = <AppIcon name="offline" color="#232C69" />;'],
    ['a colour prop in braces', "const a = <View backgroundColor={'#FFFFFF'} />;"],
    // A conditional's branch, a fallback and a template in a prop (review round 1 of B05b).
    ['a conditional colour', "const s = { color: active ? theme.colors.primary : '#FFFFFF' };"],
    ['a fallback colour', "const s = { backgroundColor: custom ?? 'white' };"],
    ['a conditional hex in another key', "const s = { tint: active ? '#FFF' : theme.colors.x };"],
    [
      'a conditional colour prop',
      "const a = <ActivityIndicator color={busy ? theme.colors.primary : '#FFFFFF'} />;",
    ],
    ['a template colour prop', 'const a = <View tintColor={`#232C69`} />;'],
  ] as const;

  it.each(COLOURS)('refuses %s in a feature file', async (_kind, code) => {
    expect(await findings(code, FEATURE)).toEqual([expect.stringMatching(/tokens/)]);
  });

  it.each(INSIDE)('lets %s use Paper, the icon set and colour literals', async (path) => {
    const code = [...PAPER.map(([, line]) => line), ...COLOURS.map(([, line]) => line)].join('\n');
    expect(await findings(code, path)).toEqual([]);
  });

  it('keeps the app rules of B04a in a feature file', async () => {
    const found = await findings(
      "import { createClient } from '@supabase/supabase-js';\nconst a = <Text>Offer a ride</Text>;\nconst s = { marginLeft: 8 };",
      FEATURE,
    );
    expect(found).toEqual([
      expect.stringMatching(/@cousj\/api-client/),
      expect.stringMatching(/i18n key/),
      expect.stringMatching(/right-to-left/),
    ]);
  });

  it('keeps the app rules of B04a inside src/ui', async () => {
    const found = await findings(
      "import { createClient } from '@supabase/supabase-js';\nconst a = <Text>Offer a ride</Text>;",
      INSIDE[0] ?? '',
    );
    expect(found).toEqual([
      expect.stringMatching(/@cousj\/api-client/),
      expect.stringMatching(/i18n key/),
    ]);
  });

  it('accepts colours read from the theme and non-colour strings', async () => {
    const code = [
      'const theme = useAppTheme();',
      "const s = { color: theme.colors.primary, backgroundColor: theme.colors.surface, position: 'absolute' };",
      'const a = <AppIcon name="offline" color="success" testID="tile" />;',
    ].join('\n');
    expect(await findings(code, FEATURE)).toEqual([]);
  });

  it('accepts a conditional between two theme colours (review round 1 of B05b)', async () => {
    const code = [
      'const c = { color: active ? theme.colors.primary : theme.colors.surface };',
      "const d = { color: mode === 'dark' ? theme.colors.primary : theme.colors.surface };",
      'const e = { backgroundColor: custom ?? theme.colors.surface };',
      'const b = <ActivityIndicator color={busy ? theme.colors.primary : theme.colors.surface} />;',
    ].join('\n');
    expect(await findings(code, FEATURE)).toEqual([]);
  });
});

// The security cross-check of Thu 12 Nov 2026 (B01b): the console's tsconfig sets allowJs and Vite bundles
// every script extension, so a .js, .jsx, .mjs, .cjs, .mts or .cts file under apps/console/src must get the
// R-2, R-5 and R-6 rules too, not only a .ts or .tsx one. The virtual fixtures are not type-checked.
describe('the console rules on every script extension (cross-check, B01b)', () => {
  const EXTENSIONS = ['js', 'jsx', 'mjs', 'cjs', 'mts', 'cts'];
  const FIXTURES = EXTENSIONS.map((extension) => `apps/console/src/fixture.${extension}`);
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: FIXTURES, ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set([
    'no-restricted-syntax',
    'no-restricted-globals',
    'no-restricted-properties',
  ]);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each(FIXTURES)('%s gets the R-2, R-5 and R-6 rules', async (filePath) => {
    const found = await findings(
      [
        "void supabase.from('reports').insert({ id: 1 });",
        "globalThis.localStorage.setItem('sb-token', x);",
        "document.cookie = 'k=v';",
        'globalThis.document.body.innerHTML = x;',
      ].join('\n'),
      filePath,
    );
    expect(found).toEqual([
      expect.stringMatching(/R-2/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-6/),
    ]);
  });

  it.each(EXTENSIONS.map((extension) => `apps/console/src/real.${extension}`))(
    '%s gets the type-checked, React hooks and console rules',
    async (path) => {
      const config = (await new ESLint({ cwd: repoRoot }).calculateConfigForFile(path)) as
        { rules?: Record<string, unknown> } | undefined;
      expect(Object.keys(config?.rules ?? {})).toEqual(
        expect.arrayContaining([
          '@typescript-eslint/no-floating-promises',
          'react-hooks/rules-of-hooks',
          'no-restricted-syntax',
          'no-restricted-properties',
        ]),
      );
    },
  );
});

// Round 1 of the cross-check's review (Thu 12 Nov 2026, B01b): Vite bundles whatever src imports, so the R-2,
// R-5 and R-6 rules cover every source file under apps/console, not only src: a helper in a new folder, a
// root module, a build script and a test file. Tests read the browser's storage to prove R-5 and reset
// jsdom's DOM, so they keep every rule but the storage bans and innerHTML; no file may import a test file.
// The virtual fixtures are not type-checked.
describe('the console rules on every console source file (cross-check review, B01b)', () => {
  const SOURCES = [
    'apps/console/lib/fixture.ts',
    'apps/console/lib/fixture.js',
    'apps/console/fixture.jsx',
    'apps/console/src/deep/fixture.mts',
  ];
  const TESTS = [
    'apps/console/src/fixture.test.ts',
    'apps/console/src/fixture.test.tsx',
    'apps/console/src/fixture.test.js',
    'apps/console/scripts/fixture.test.ts',
    'apps/console/src/test-setup.ts',
  ];
  const SCRIPT = 'apps/console/scripts/fixture.mjs';
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: {
      files: [...SOURCES, ...TESTS, SCRIPT],
      ...tseslint.configs.disableTypeChecked,
    },
  });
  const RULES = new Set([
    'no-restricted-syntax',
    'no-restricted-imports',
    'no-restricted-globals',
    'no-restricted-properties',
    'no-console',
  ]);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  const BANNED = [
    "void supabase.from('reports').insert({ id: 1 });",
    "globalThis.localStorage.setItem('sb-token', x);",
    "localStorage.setItem('sb-token', x);",
    "document.cookie = 'k=v';",
    'globalThis.document.body.innerHTML = x;',
    'element.outerHTML = x;',
  ].join('\n');

  it.each(SOURCES)('%s gets the R-2, R-5 and R-6 rules', async (filePath) => {
    expect(await findings(BANNED, filePath)).toEqual([
      expect.stringMatching(/R-2/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-6/),
      expect.stringMatching(/R-6/),
    ]);
  });

  it.each(TESTS)(
    '%s gets every console rule but the storage bans and innerHTML',
    async (filePath) => {
      expect(await findings(`${BANNED}\nconsole.log(x);`, filePath)).toEqual([
        expect.stringMatching(/R-2/),
        expect.stringMatching(/R-6/),
        expect.stringMatching(/console/),
      ]);
    },
  );

  it.each(TESTS)('%s may read storage and reset the DOM to prove R-5', async (filePath) => {
    const code = [
      'localStorage.clear();',
      'expect(localStorage.length).toBe(0);',
      "expect(document.cookie).toBe('');",
      "document.head.innerHTML = '';",
    ].join('\n');
    expect(await findings(code, filePath)).toEqual([]);
  });

  it('the build script gets the R-2, R-5 and R-6 rules and may print the build log', async () => {
    expect(await findings(`${BANNED}\nconsole.error(x);`, SCRIPT)).toEqual([
      expect.stringMatching(/R-2/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-6/),
      expect.stringMatching(/R-6/),
    ]);
  });

  it.each([
    "import { x } from './components/Shell.test';",
    "import { x } from './Shell.test.tsx';",
    "import '../test-setup';",
    "import x from '../src/test-setup.ts';",
    "const x = await import('./fixture.test.js');",
  ])('no console file imports a test file: %s', async (code) => {
    for (const filePath of [...SOURCES, SCRIPT]) {
      expect(await findings(code, filePath)).toEqual([expect.stringMatching(/test file/)]);
    }
  });

  it.each([
    'apps/console/lib/real.ts',
    'apps/console/lib/real.js',
    'apps/console/src/real.test.tsx',
    'apps/console/src/real.test.js',
    'apps/console/scripts/real.mjs',
    'apps/console/vite.config.ts',
  ])('%s gets the console rules', async (path) => {
    const config = (await new ESLint({ cwd: repoRoot }).calculateConfigForFile(path)) as
      { rules?: Record<string, unknown> } | undefined;
    expect(Object.keys(config?.rules ?? {})).toEqual(
      expect.arrayContaining([
        'no-restricted-syntax',
        'no-restricted-imports',
        'no-restricted-properties',
      ]),
    );
  });
});

// Round 2 of the cross-check's review (Thu 13 Nov 2026, B01b). A test file could still reach the bundle
// through import.meta.glob or an import() or require() whose path is built at run time, which the rules
// above read only as a plain string. A console source in a folder named build/, coverage/ or .expo/ was
// ignored by the repository-wide ignores. And public/, which Vite copies into dist/ as it is, matched the
// lighter test rules. The virtual fixtures are not type-checked.
describe('the console rules, cross-check review round 2 (B01b)', () => {
  const SOURCES = [
    'apps/console/src/fixture.ts',
    'apps/console/lib/fixture.js',
    'apps/console/scripts/fixture.mjs',
  ];
  const HIDDEN = [
    'apps/console/src/build/fixture.ts',
    'apps/console/src/features/build/Fixture.tsx',
    'apps/console/src/coverage/fixture.ts',
    'apps/console/src/.expo/fixture.ts',
  ];
  const PUBLIC = ['apps/console/public/fixture.test.js', 'apps/console/public/sw.test.mjs'];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: {
      files: [...SOURCES, ...HIDDEN, ...PUBLIC],
      ...tseslint.configs.disableTypeChecked,
    },
  });
  const RULES = new Set([
    'no-restricted-syntax',
    'no-restricted-imports',
    'no-restricted-globals',
    'no-restricted-properties',
  ]);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    expect(messages.filter((message) => message.ruleId === null)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each([
    "const m = import.meta.glob('./**/*.test.tsx', { eager: true });",
    "const m = import.meta.glob('./features/**/*.tsx');",
    "const m = import.meta.glob(['./a/*.ts', '!./a/*.test.ts']);",
    "const m = import.meta.globEager('./*.ts');",
  ])('refuses import.meta.glob, which can bring a test file into the bundle: %s', async (code) => {
    for (const filePath of SOURCES) {
      expect(await findings(code, filePath)).toEqual([expect.stringMatching(/import\.meta\.glob/)]);
    }
  });

  it.each([
    'const x = await import(`./${n}.test.tsx`);',
    'const x = await import(name);',
    "const x = await import('./pages/' + name);",
    'const x = require(`./${n}`);',
    'const x = require(name);',
  ])('refuses an import() or require() whose path is not a plain string: %s', async (code) => {
    for (const filePath of SOURCES) {
      expect(await findings(code, filePath)).toEqual([expect.stringMatching(/plain string/)]);
    }
  });

  it.each([
    'const x = await import(`./Shell.test`);',
    'const x = await import(`../test-setup.ts`);',
    'const x = require(`./Shell.test.tsx`);',
  ])('reads a template path without expressions as a string: %s', async (code) => {
    for (const filePath of SOURCES) {
      expect(await findings(code, filePath)).toEqual([expect.stringMatching(/test file/)]);
    }
  });

  it('accepts plain import paths and the other uses of import.meta', async () => {
    const code = [
      "const a = await import('./pages/not-found/NotFoundPage');",
      'const b = await import(`./pages/Page`);',
      'const c = import.meta.env.VITE_SUPABASE_URL;',
      'const d = new URL(`../dist`, import.meta.url);',
      'const e = import.meta.main;',
    ].join('\n');
    for (const filePath of SOURCES) expect(await findings(code, filePath)).toEqual([]);
  });

  const BANNED = [
    "globalThis.localStorage.setItem('sb-token', x);",
    "localStorage.setItem('sb-token', x);",
    'element.innerHTML = x;',
  ].join('\n');

  it.each(HIDDEN)('%s is linted with the console rules', async (filePath) => {
    expect(await new ESLint({ cwd: repoRoot }).isPathIgnored(filePath)).toBe(false);
    expect(await findings(BANNED, filePath)).toEqual([
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-6/),
    ]);
  });

  it.each([
    'apps/console/dist/assets/index.js',
    'apps/console/node_modules/x/index.js',
    'apps/mobile/build/x.ts',
    'coverage/console/x.js',
  ])('still leaves the generated %s out', async (filePath) => {
    expect(await new ESLint({ cwd: repoRoot }).isPathIgnored(filePath)).toBe(true);
  });

  it.each(PUBLIC)('%s, copied into dist/ as it is, gets the full rules', async (filePath) => {
    expect(await findings(BANNED, filePath)).toEqual([
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-5/),
      expect.stringMatching(/R-6/),
    ]);
  });
});

// Rule (4) of design 09 §2.6 (B13b): no server-only code in an app, the Edge Functions and @cousj/push,
// by package name or by a relative path, static, dynamic or required; in the app (its UI rails too) and
// the console alike.
describe('rule (4): no server-only code in the apps (design 09 §2.6; B13b)', () => {
  const files = [
    'apps/mobile/src/app/fixture.tsx',
    'apps/mobile/src/ui/fixture.tsx',
    'apps/mobile/app.config.fixture.ts',
    'apps/console/src/fixture.tsx',
  ];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files, ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set(['no-restricted-syntax', 'no-restricted-imports']);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each(
    files.flatMap((file) =>
      [
        "import { ExpoPushProvider } from '@cousj/push';",
        "import { FakePushProvider } from '@cousj/push/src/fake.ts';",
        "import { dispatch } from '../../../../supabase/functions/notify-dispatch/dispatch.ts';",
        "import { MAX_SEND } from '../../../packages/push/src/provider.ts';",
        "const push = import('@cousj/push');",
        "const auth = import('../../../supabase/functions/_shared/internal-auth.ts');",
        "const push = require('@cousj/push');",
      ].map((code) => [file, code] as const),
    ),
  )('%s: refuses %s', async (file, code) => {
    const found = await findings(code, file);
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.join('\n')).toMatch(/server-only/);
  });

  it('accepts the app’s own modules and the shared client packages', async () => {
    expect(
      await findings(
        [
          "import { tk } from '@cousj/i18n';",
          "import { pushPermission } from '../lib/push-permission.ts';",
          "import { pushed } from './pushed.ts';",
        ].join('\n'),
        'apps/mobile/src/app/fixture.tsx',
      ),
    ).toEqual([]);
  });
});

// The retro review of #35 (B01b, Mon 16 Nov 2026): rule (3) refused only @supabase/supabase-js, so the
// client packages it is built from, and a template-literal import(), passed in both apps; rule (5) was
// no-console alone, which sees only a direct `console.x`, so `globalThis.console.log` and an alias of
// console passed. In the app (its UI rails too) and the console alike.
describe('rules (3) and (5), the retro review of #35 (B01b)', () => {
  const files = [
    'apps/mobile/src/app/fixture.tsx',
    'apps/mobile/src/ui/fixture.tsx',
    'apps/console/src/fixture.tsx',
  ];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files, ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set(['no-restricted-syntax', 'no-restricted-imports', 'no-console']);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each(
    files.flatMap((file) =>
      [
        "import { PostgrestClient } from '@supabase/postgrest-js';",
        "import { AuthClient } from '@supabase/auth-js';",
        "import { RealtimeClient } from '@supabase/realtime-js';",
        "import { StorageClient } from '@supabase/storage-js';",
        "export { PostgrestClient } from '@supabase/postgrest-js';",
        "const m = import('@supabase/postgrest-js');",
        'const m = import(`@supabase/supabase-js`);',
        'const m = import(`@supabase/${name}`);',
        "const m = require('@supabase/realtime-js');",
        'const m = require(`@supabase/supabase-js`);',
      ].map((code) => [file, code] as const),
    ),
  )('%s: refuses %s (only @cousj/api-client talks to Supabase)', async (file, code) => {
    const found = await findings(`const name = 'x';\n${code}`, file);
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.join('\n')).toMatch(/@cousj\/api-client/);
  });

  it.each(
    files.flatMap((file) =>
      [
        "globalThis.console.log('x');",
        "window.console.log('x');",
        "self.console.warn('x');",
        "globalThis['console'].log('x');",
        "const { log } = console;\nlog('x');",
        "const out = console;\nout.log('x');",
        "const { log } = globalThis.console;\nlog('x');",
      ].map((code) => [file, code] as const),
    ),
  )('%s: refuses console output through %s', async (file, code) => {
    const found = await findings(code, file);
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.join('\n')).toMatch(/console/i);
  });

  it.each(files)(
    '%s: accepts api-client, a console spy in a test and other uses of the word',
    async (file) => {
      expect(
        await findings(
          [
            "import { tk } from '@cousj/i18n';",
            "const client = import('@cousj/api-client');",
            "const spy = jest.spyOn(console, 'warn');",
            'const settings = { console: true };',
            'const kind = settings.console;',
          ].join('\n'),
          file,
        ),
      ).toEqual([]);
    },
  );
});

// Round 1 of this lane's own review (B01b, Mon 16 Nov 2026): rule (5) still let console through when it
// was destructured out of a global object, when the global object itself was taken into a name, or when
// the key was a template literal; rule (4) let a template-literal import() or require() of the server-only
// code through, as rule (3) did before the retro review of #35. In the app (its UI rails too), its config
// file for rule (4), and the console alike.
describe('rules (4) and (5), round 1 of the retro lane (B01b)', () => {
  const consoleFiles = [
    'apps/mobile/src/app/fixture.tsx',
    'apps/mobile/src/ui/fixture.tsx',
    'apps/console/src/fixture.tsx',
  ];
  const serverOnlyFiles = [...consoleFiles, 'apps/mobile/app.config.fixture.ts'];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: serverOnlyFiles, ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set(['no-restricted-syntax', 'no-restricted-imports', 'no-console']);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each(
    consoleFiles.flatMap((file) =>
      [
        "const { console } = globalThis;\nconsole.log('x');",
        "const { console: out } = globalThis;\nout.log('x');",
        "const { 'console': out } = window;\nout.log('x');",
        "let out;\n({ console: out } = self);\nout.log('x');",
        "const g = globalThis;\ng.console.log('x');",
        "let g;\ng = window;\ng.console.log('x');",
        "const g = globalThis as { console: Console };\ng.console.log('x');",
        "globalThis[`console`].log('x');",
      ].map((code) => [file, code] as const),
    ),
  )('%s: refuses console output through %s', async (file, code) => {
    const found = await findings(code, file);
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.join('\n')).toMatch(/console/i);
  });

  it.each(consoleFiles)('%s: accepts other reads of a global object', async (file) => {
    expect(
      await findings(
        [
          'const { fetch } = globalThis;',
          'const original = globalThis.fetch;',
          'installWebCrypto(globalThis);',
          'const f = globalThis[`fetch`];',
          'const settings = { console: true };',
          'const { console: flag } = settings;',
        ].join('\n'),
        file,
      ),
    ).toEqual([]);
  });

  it.each(
    serverOnlyFiles.flatMap((file) =>
      [
        'const push = import(`@cousj/push`);',
        'const push = import(`@cousj/push/${name}`);',
        'const push = require(`@cousj/push`);',
        'const dispatch = import(`../../../../supabase/functions/notify-dispatch/dispatch.ts`);',
        'const provider = require(`${name}/packages/push/src/provider.ts`);',
      ].map((code) => [file, code] as const),
    ),
  )('%s: refuses %s (no server-only code in an app)', async (file, code) => {
    const found = await findings(`const name = 'x';\n${code}`, file);
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.join('\n')).toMatch(/server-only/);
  });
});

// Round 2 of this lane's own review (B01b, Mon 16 Nov 2026): rule (5) followed `as`, `satisfies` and `!`
// only in the round 1 selectors, and one level of them only, so a cast on a global object or on console
// itself still let console through (`satisfies` and `as unknown as` pass the type-aware rules too). A
// default parameter, a global object reached through another one and a global object destructured out of
// another one passed as well. In the app (its UI rails too) and the console alike.
describe('rule (5), round 2 of the retro lane (B01b)', () => {
  const files = [
    'apps/mobile/src/app/fixture.tsx',
    'apps/mobile/src/ui/fixture.tsx',
    'apps/console/src/fixture.tsx',
  ];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files, ...tseslint.configs.disableTypeChecked },
  });
  const RULES = new Set(['no-restricted-syntax', 'no-restricted-imports', 'no-console']);

  async function findings(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => RULES.has(message.ruleId ?? ''))
      .map((message) => message.message);
  }

  it.each(
    files.flatMap((file) =>
      [
        "(globalThis satisfies object).console.log('x');",
        "(globalThis as any).console.log('x');",
        "globalThis!.console.log('x');",
        "(window as Window).console.log('x');",
        "(globalThis as any)['console'].log('x');",
        "(globalThis as any)[`console`].log('x');",
        "const { log } = (globalThis satisfies object).console;\nlog('x');",
        "(globalThis as unknown as { console: Console }).console.log('x');",
        "const c = console as Console;\nc.log('x');",
        "const c = console satisfies Console;\nc.log('x');",
        "const { log } = console satisfies Console;\nlog('x');",
        "(console satisfies Console).log('x');",
        "const g = globalThis as unknown as { console: Console };\ng.console.log('x');",
        "const { console: c } = globalThis as unknown as { console: Console };\nc.log('x');",
        "function f(g = globalThis) {\n  g.console.log('x');\n}\nf();",
        "function f(c = console) {\n  c.log('x');\n}\nf();",
        "function f({ console: c } = globalThis) {\n  c.log('x');\n}\nf();",
        "globalThis.window.console.log('x');",
        "window.self.console.log('x');",
        "const w = globalThis.window;\nw.console.log('x');",
        "const { window: w } = globalThis;\nw.console.log('x');",
        "const { console: c } = globalThis.window;\nc.log('x');",
      ].map((code) => [file, code] as const),
    ),
  )('%s: refuses console output through %s', async (file, code) => {
    const found = await findings(code, file);
    expect(found.length).toBeGreaterThanOrEqual(1);
    expect(found.join('\n')).toMatch(/console|globalThis/);
  });

  it.each(files)('%s: accepts other casts and defaults of a global object', async (file) => {
    expect(
      await findings(
        [
          'const { fetch } = globalThis as typeof globalThis;',
          'const original = (globalThis as { fetch: typeof fetch }).fetch;',
          '(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;',
          'function f(read = globalThis.fetch, flag = settings.console) {\n  return [read, flag];\n}',
          'const settings = { console: true, window: 1 };',
          'const { window: frame } = settings;',
          'installWebCrypto(globalThis as typeof globalThis);',
        ].join('\n'),
        file,
      ),
    ).toEqual([]);
  });
});

// B27 (08 L-2, PT-LIVE-06; 05 §1's banned list): foreground location only. No call in the app may ask for
// background location or start the OS's geofencing, however it is reached; a planted call turns lint red.
describe('the location guard: no background location, no geofencing (08 L-2; B27)', () => {
  // A feature file (the UI rails' block) and a config plugin outside src/ (appRules' block only; round 1)
  const FILES = ['apps/mobile/src/features/fixture.tsx', 'apps/mobile/plugins/fixture.ts'];
  const eslint = new ESLint({
    cwd: repoRoot,
    overrideConfig: { files: FILES, ...tseslint.configs.disableTypeChecked },
  });

  async function guard(code: string, filePath: string): Promise<string[]> {
    const [result] = await eslint.lintText(code, { filePath });
    const messages = result?.messages ?? [];
    expect(messages.filter((message) => message.fatal === true)).toEqual([]);
    return messages
      .filter((message) => message.ruleId === 'no-restricted-syntax')
      .map((message) => message.message)
      .filter((message) => /08 L-2/.test(message));
  }

  const PLANTED = [
    ['a member call', 'void Location.requestBackgroundPermissionsAsync();'],
    [
      'a destructured name',
      'const { requestBackgroundPermissionsAsync: ask } = Location;\nvoid ask();',
    ],
    [
      'a named import',
      "import { startGeofencingAsync } from 'expo-location';\nvoid startGeofencingAsync('t', []);",
    ],
    ['a computed key', "void Location['startGeofencingAsync']('t', []);"],
    ['a template key', 'void Location[`requestBackgroundPermissionsAsync`]();'],
    // Review round 1: expo-location's hook form of the same request
    [
      'the permissions hook',
      "import { useBackgroundPermissions } from 'expo-location';\nexport const useAsk = () => useBackgroundPermissions()[1];",
    ],
  ] as const;

  it.each(FILES)('refuses every planted call in %s', async (file) => {
    for (const [kind, code] of PLANTED) {
      // One finding per place the banned name appears (an import and its call give two)
      expect({ kind, found: (await guard(code, file)).length > 0 }).toEqual({ kind, found: true });
    }
  });

  it('accepts foreground location', async () => {
    expect(
      await guard(
        'void Location.requestForegroundPermissionsAsync();\nvoid Location.getForegroundPermissionsAsync();',
        FILES[0] ?? '',
      ),
    ).toEqual([]);
  });
});
