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
