import { describe, expect, it } from 'vitest';
import { expectedReports, skippedCases, workspaceDirs } from './junit-skips.ts';

const report = (cases: string): string =>
  `<?xml version="1.0" encoding="UTF-8" ?>\n<testsuites name="vitest tests">\n<testsuite name="checks/a.test.ts">\n${cases}</testsuite>\n</testsuites>\n`;

describe('skippedCases (design 09 §3.2 C3, from the JUnit report the runner wrote)', () => {
  it('lists every skipped or todo test case, whatever the source looked like', () => {
    const xml = report(
      [
        '<testcase classname="checks/a.test.ts" name="runs" time="0.001">\n</testcase>',
        '<testcase classname="checks/a.test.ts" name="skipped" time="0">\n<skipped/>\n</testcase>',
        '<testcase classname="checks/a.test.ts" name="a &quot;todo&quot;" time="0">\n<skipped/>\n</testcase>',
        '',
      ].join('\n'),
    );
    expect(skippedCases(xml)).toEqual([
      'checks/a.test.ts > skipped',
      'checks/a.test.ts > a "todo"',
    ]);
  });

  it('accepts a report where every case ran', () => {
    expect(
      skippedCases(report('<testcase classname="c" name="runs" time="0.1"></testcase>\n')),
    ).toEqual([]);
  });
});

describe('expectedReports (B02a review: a test workspace without a report would go unchecked)', () => {
  it('expects junit/<folder>.xml from every workspace with a test script', () => {
    expect(
      expectedReports([
        { dir: 'tools', hasTest: true },
        { dir: 'packages/config', hasTest: false },
        { dir: 'apps/mobile', hasTest: true },
      ]),
    ).toEqual(['tools.xml', 'mobile.xml']);
  });
});

describe('workspaceDirs (Codex round 2, B02a: no workspace may escape the report check)', () => {
  const list = (dir: string): string[] => (dir === 'apps' ? ['mobile', 'console'] : []);

  it('expands folder and folder/* patterns', () => {
    expect(workspaceDirs(['tools', 'apps/*'], list)).toEqual([
      'tools',
      'apps/mobile',
      'apps/console',
    ]);
  });

  it('refuses a pattern it cannot expand, instead of dropping it', () => {
    expect(() => workspaceDirs(['tools', 'packages/**'], list)).toThrow(
      'unsupported workspace pattern packages/**',
    );
    expect(() => workspaceDirs(['!apps/old'], list)).toThrow(
      'unsupported workspace pattern !apps/old',
    );
  });
});
