// B10: the canary (design 08 §7.5, 09 §4.3). A test-only migration gives private.canary a deliberately wrong
// policy; the pgTAP run must then fail, on the canary's generated file and on nothing else.
import { describe, expect, it } from 'vitest';
import { read } from '../checks/lib/repo.ts';
import { CANARY_SQL, canaryFindings, canaryReadFindings, failedFiles } from './canary.ts';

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

  // B02a (the audit of Thu 26 Nov 2026, T11): Node stops the child when its output passes maxBuffer and
  // sets `error`, with no exit status. The cut text is then not judged: the reason is the error.
  it('reports the error, not the cut output, when Node could not run pnpm db:test to its end', () => {
    const cut = summary(['/dev/cousj/supabase/tests/rls/public.profiles.test.sql']);
    expect(canaryFindings(1, cut, new Error('spawnSync cmd.exe ENOBUFS'))).toEqual([
      'pnpm db:test did not run to its end (spawnSync cmd.exe ENOBUFS), so its output proves nothing',
    ]);
  });
});

describe('canaryReadFindings (review F2)', () => {
  const failing = (lines: string[]): string =>
    [
      '/dev/cousj/supabase/tests/rls/private.canary.test.sql .................',
      ...lines,
      `Failed ${String(lines.length)}/67 subtests`,
    ].join('\n');

  it('fails when the canary file fails on its catalog checks alone: no persona read check caught the policy', () => {
    const output = failing([
      '# Failed test 2: "private.canary has no policy"',
      '# Failed test 3: "anon, authenticated and service_role hold no privilege on private.canary"',
    ]);
    expect(canaryReadFindings(output)).toEqual([
      'no persona read check of supabase/tests/rls/private.canary.test.sql failed: the persona checks did not catch the wrong policy',
    ]);
  });

  it('passes when a persona read check of private.canary failed', () => {
    const output = failing([
      '# Failed test 2: "private.canary has no policy"',
      '# Failed test 6: "U-DRV reads nothing of any_row of private.canary (reads 1 of 1)"',
      '# Failed test 19: "ADM reads nothing of any_row of private.canary (reads 1 of 1)"',
    ]);
    expect(canaryReadFindings(output)).toEqual([]);
  });

  it('does not count a read check of another table', () => {
    const output = failing([
      '# Failed test 6: "U-DRV reads nothing of another_member of public.profiles (reads 13 of 13)"',
    ]);
    expect(canaryReadFindings(output)).toHaveLength(1);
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
