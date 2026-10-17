import { describe, expect, it } from 'vitest';
import { findSkips, isTestFile } from './no-skipped-tests.ts';

// The markers are assembled here so that this file never contains one itself.
const call = (target: string, modifier: string): string =>
  `${target}.${modifier}('a case', () => {});`;

describe('isTestFile', () => {
  it('covers the unit, component, E2E and pgTAP test files', () => {
    for (const path of [
      'tools/checks/env-check.test.ts',
      'apps/mobile/src/ui/Button.test.tsx',
      'apps/console/e2e/reports.spec.ts',
      'packages/schemas/src/trip.spec.mjs',
      'supabase/tests/rls/trips.sql',
      'supabase/functions/media-upload/index.test.ts',
    ]) {
      expect(isTestFile(path)).toBe(true);
    }
  });

  it('leaves out source files, the design sources and the docs', () => {
    for (const path of [
      'tools/checks/env-check.ts',
      'supabase/migrations/20261101000000_b03_baseline.sql',
      'design/tools/profile-lab/make-board.test.mjs',
      'docs/td/13-quality-and-testing.md',
    ]) {
      expect(isTestFile(path)).toBe(false);
    }
  });
});

describe('findSkips (design 09 §3.2 C3, §4.11)', () => {
  it('finds .skip, .only, .todo, skipIf, runIf and fixme on every runner', () => {
    for (const [target, modifier] of [
      ['it', 'skip'],
      ['it', 'only'],
      ['it', 'todo'],
      ['test', 'skipIf(process.env.CI)'],
      ['test', 'runIf(false)'],
      ['describe', 'skip'],
      ['describe', 'only'],
      ['test.describe', 'fixme'],
      ['test', 'fixme'],
      ['it.concurrent', 'skip'],
      ['suite', 'skip'],
    ] as const) {
      const text = `import { it } from 'vitest';\n${call(target, modifier)}\n`;
      expect(findSkips('a.test.ts', text), `${target}.${modifier}`).toEqual([
        `a.test.ts:2: ${call(target, modifier)}`,
      ]);
    }
  });

  it('finds the x- and f- prefixed forms', () => {
    for (const fn of ['x' + 'it', 'x' + 'describe', 'x' + 'test', 'f' + 'it', 'f' + 'describe']) {
      expect(findSkips('a.spec.ts', `${fn}('a case', () => {});\n`)).toHaveLength(1);
    }
  });

  it("finds pgTAP's skip and todo", () => {
    const sql = `select plan(2);\nselect ${'sk' + 'ip'}('later', 1);\nselect ${'to' + 'do'}('later', 1);\n`;
    expect(findSkips('supabase/tests/rls/trips.sql', sql)).toEqual([
      `supabase/tests/rls/trips.sql:2: select ${'sk' + 'ip'}('later', 1);`,
      `supabase/tests/rls/trips.sql:3: select ${'to' + 'do'}('later', 1);`,
    ]);
  });

  it('leaves ordinary tests and look-alike names alone', () => {
    const text = [
      "it('skips nothing', () => {});",
      "test('only the owner may edit', () => {});",
      'const skip = 2; const todo = []; split(x); visit(y);',
      'expect(list.only).toBe(1);',
      "describe('fit for purpose', () => {});",
    ].join('\n');
    expect(findSkips('a.test.ts', text)).toEqual([]);
  });

  it('reports the line number with Windows line endings too', () => {
    expect(findSkips('a.test.ts', `\r\n${call('it', 'only')}\r\n`)).toEqual([
      `a.test.ts:2: ${call('it', 'only')}`,
    ]);
  });
});

describe('findSkips on the forms Codex found (B02a review)', () => {
  it('follows an imported alias of a runner', () => {
    const text = [
      "import { expect, it as checkCase } from 'vitest';",
      "checkCase('control', () => expect(true).toBe(true));",
      call('checkCase', 'skip'),
    ].join('\n');
    expect(findSkips('a.test.ts', text)).toEqual([`a.test.ts:3: ${call('checkCase', 'skip')}`]);
  });

  it('finds a chain split over two lines, on the line of the modifier', () => {
    const text = `it\n  .${'sk' + 'ip'}('a case', () => {});\n`;
    expect(findSkips('a.test.ts', text)).toEqual([
      `a.test.ts:2: .${'sk' + 'ip'}('a case', () => {});`,
    ]);
  });

  it('ignores a marker inside a comment', () => {
    expect(
      findSkips('a.test.ts', `// ${call('it', 'skip')}\n/* ${call('it', 'only')} */\n`),
    ).toEqual([]);
  });
});

describe('findSkips on the forms the Claude review found (B02a)', () => {
  const one = (text: string): string[] => findSkips('a.test.ts', text);

  it("finds Deno's and std/bdd's ignore forms, and only or ignore in an options object", () => {
    expect(one(`Deno.test.${'ign' + 'ore'}('a case', () => {});`)).toHaveLength(1);
    expect(one(`it.${'ign' + 'ore'}('a case', () => {});`)).toHaveLength(1);
    expect(
      one(`Deno.test({\n  name: 'a case',\n  ${'ign' + 'ore'}: true,\n  fn() {},\n});`),
    ).toEqual([`a.test.ts:3: ${'ign' + 'ore'}: true,`]);
    expect(one(`Deno.test({ name: 'a case', ${'on' + 'ly'}: true, fn() {} });`)).toHaveLength(1);
    expect(one(`Deno.test({ name: 'a case', ${'ign' + 'ore'}: false, fn() {} });`)).toEqual([]);
  });

  it('finds a skip at run time through the test context or Playwright', () => {
    expect(one(`it('a case', (ctx) => {\n  ctx.${'sk' + 'ip'}();\n});`)).toHaveLength(1);
    expect(one(`it('a case', ({ ${'sk' + 'ip'} }) => {\n  ${'sk' + 'ip'}();\n});`)).toHaveLength(1);
    expect(
      one(`test('a case', async ({ page }, testInfo) => {\n  testInfo.${'sk' + 'ip'}(true);\n});`),
    ).toHaveLength(1);
    expect(one(`test.info().${'fix' + 'me'}();`)).toHaveLength(1);
  });

  it('finds the expected-failure markers and a shuffled skip', () => {
    for (const text of [
      `it.${'fai' + 'ls'}('a case', () => {});`,
      `test.${'fai' + 'ling'}('a case', () => {});`,
      `test.${'fa' + 'il'}('a case', () => {});`,
      `describe.shuffle.${'sk' + 'ip'}('a suite', () => {});`,
    ]) {
      expect(one(text), text).toHaveLength(1);
    }
  });
});

describe('isTestFile and Jest __tests__ folders (Claude review, B02a)', () => {
  it('covers every file Jest runs under a __tests__ folder', () => {
    expect(isTestFile('apps/mobile/src/features/trip/__tests__/TripCard.tsx')).toBe(true);
  });
});

describe('findSkips on the bracket form (Claude review, B02a)', () => {
  it('finds the bracket form of the modifiers', () => {
    expect(findSkips('a.test.ts', `it['${'sk' + 'ip'}']('a case', () => {});`)).toHaveLength(1);
    expect(findSkips('a.test.ts', `test["${'on' + 'ly'}"]('a case', () => {});`)).toHaveLength(1);
  });
});

describe('findSkips look-alikes (Claude review tools-8, B02a)', () => {
  it('leaves a method named fit, a field named todo and a SQL comment alone', () => {
    expect(findSkips('a.test.ts', 'camera.fit(bounds);\n')).toEqual([]);
    expect(findSkips('a.test.ts', 'expect(state.context.todo).toEqual([]);\n')).toEqual([]);
    expect(findSkips('supabase/tests/a.sql', '-- TODO (B10): cover the svc role\n')).toEqual([]);
  });
});

describe('findSkips, review round 2 (Codex, B02a)', () => {
  it('follows a local alias of a runner, also through another alias', () => {
    const text = [
      "import { expect, it } from 'vitest';",
      'const checkCase = it;',
      'const again = checkCase;',
      `again.${'fai' + 'ls'}('a case', () => {`,
      '  expect(1).toBe(2);',
      '});',
    ].join('\n');
    expect(findSkips('a.test.ts', text)).toEqual([
      `a.test.ts:4: again.${'fai' + 'ls'}('a case', () => {`,
    ]);
  });

  it('leaves data keys named only or ignore, and a pagination skip(), alone', () => {
    const text = [
      "it('handles options and pagination', () => {",
      `  const options = { ${'on' + 'ly'}: ['id'], ${'ign' + 'ore'}: true };`,
      '  const query = { skip: (count: number) => count };',
      `  expect(query.${'sk' + 'ip'}(10)).toBe(10);`,
      '});',
    ].join('\n');
    expect(findSkips('a.test.ts', text)).toEqual([]);
  });
});
