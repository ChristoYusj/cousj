// B10: the canary (design 08 §7.5, 09 §4.3). A test-only migration gives private.canary a deliberately wrong
// policy; the pgTAP run must then fail, on the canary's generated file and on nothing else.
import { describe, expect, it } from 'vitest';
import { read } from '../checks/lib/repo.ts';
import { CANARY_SQL, canaryFindings, failedFiles } from './canary.ts';

const summary = (files: string[]): string =>
  [
    '/dev/cousj/supabase/tests/rls/public.profiles.test.sql .... ok',
    '',
    'Test Summary Report',
    '-------------------',
    ...files.map((file) => `${file}    (Wstat: 0 Tests: 52 Failed: 14)\n  Failed tests:  3-16`),
    'Files=12, Tests=900,  6 wallclock secs',
    'Result: FAIL',
  ].join('\n');

describe('failedFiles', () => {
  it('reads the failing files from pg_prove’s summary', () => {
    expect(
      failedFiles(
        summary([
          '/dev/cousj/supabase/tests/rls/private.canary.test.sql',
          '/dev/cousj/supabase/tests/rpc/x.test.sql',
        ]),
      ),
    ).toEqual(['supabase/tests/rls/private.canary.test.sql', 'supabase/tests/rpc/x.test.sql']);
  });
});

describe('canaryFindings', () => {
  it('passes when the run fails on the canary file alone', () => {
    expect(
      canaryFindings(1, summary(['/dev/cousj/supabase/tests/rls/private.canary.test.sql'])),
    ).toEqual([]);
  });

  it('fails when the run passes: the harness missed the wrong policy', () => {
    expect(canaryFindings(0, 'All tests successful.\nResult: PASS')).toEqual([
      'the pgTAP run passed with the wrong policy on private.canary: the harness does not catch it',
    ]);
  });

  it('fails when another file fails too, or the canary file does not', () => {
    expect(
      canaryFindings(
        1,
        summary([
          '/dev/cousj/supabase/tests/rls/private.canary.test.sql',
          '/dev/cousj/supabase/tests/rls/public.profiles.test.sql',
        ]),
      ),
    ).toEqual([
      'supabase/tests/rls/public.profiles.test.sql failed too: the canary run must fail on the canary alone',
    ]);
    expect(canaryFindings(1, 'psql: error: connection refused')).toEqual([
      'the run failed, but not on supabase/tests/rls/private.canary.test.sql',
    ]);
  });
});

describe('the canary migration', () => {
  it('creates private.canary with RLS on, a policy that lets every member read and the grant to do so', () => {
    const sql = read(CANARY_SQL);
    expect(sql).toMatch(/create table private\.canary/);
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(
      /create policy \w+ on private\.canary for select to authenticated using \(true\)/,
    );
    expect(sql).toMatch(/grant select on private\.canary to authenticated/);
    expect(CANARY_SQL.startsWith('supabase/tests/')).toBe(false); // pg_prove would run it as a test
  });
});
