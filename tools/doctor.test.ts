import { describe, expect, it } from 'vitest';
import { toolVersion } from './ci/fetch-tool.ts';
import { authAllowListCheck, checks } from './doctor.ts';

describe('the doctor (design 01 §5.2.1, 09 §2.3)', () => {
  // B03a adds Docker and the Supabase CLI, as the B01a stub announced (01 §5.2.5).
  it('runs its eight checks and reports a detail for each', () => {
    const results = checks();
    expect(results.map((check) => check.name)).toEqual([
      'Node 24.12 or newer 24.x',
      expect.stringMatching(/^pnpm \d+\.\d+\.\d+$/),
      'repo at C:/dev/cousj',
      'hooks enabled',
      `gitleaks ${toolVersion('gitleaks')}`,
      '.wslconfig present',
      'Docker engine running',
      expect.stringMatching(/^Supabase CLI \d+\.\d+\.\d+$/),
    ]);
    for (const check of results) expect(check.detail).not.toBe('');
    expect(results[0]?.ok).toBe(true);
    // Eight external commands; pnpm exec alone takes seconds on Windows. Alone the test takes about
    // 6 s; inside a full `pnpm verify`, with the local stack's containers busy, the Docker and pnpm
    // commands took over 30 s twice on Tue 10 Nov 2026. The limit is this test's own; no assertion changes.
  }, 120_000);
});

// B09 review R1-3: `pnpm db:reset` drops the database-level sign-in allow-lists that both auth hooks read,
// and `pnpm dev:up` (tools/keycloak/auth-gucs.ts) sets them again. The doctor says so when the local
// database answers; when it does not, this check reports nothing and fails nothing.
describe('the doctor: the local sign-in allow-lists (B09 review R1-3)', () => {
  it('fails with the fix when the database answers and a list is unset', () => {
    const check = authAllowListCheck(() => '||');
    expect(check?.ok).toBe(false);
    expect(check?.detail).toContain('app.auth_allowed_providers');
    expect(check?.detail).toContain('app.auth_allowed_tids');
    expect(check?.detail).toContain('app.auth_allowed_email_domains');
    expect(check?.detail).toContain('pnpm dev:up');
    expect(check?.detail).toContain('node tools/keycloak/auth-gucs.ts');
    expect(authAllowListCheck(() => 'keycloak||demo.usj.test')?.detail).not.toContain(
      'app.auth_allowed_providers',
    );
  });

  it('passes when the three lists are set', () => {
    const check = authAllowListCheck(
      () => 'keycloak|11111111-1111-4111-8111-111111111111|demo.usj.test,net.demo.usj.test',
    );
    expect(check?.ok).toBe(true);
    expect(check?.detail).not.toBe('');
  });

  it('reports nothing when the local database does not answer', () => {
    expect(authAllowListCheck(() => undefined)).toBeUndefined();
  });

  it('asks the local database itself by default, without throwing', () => {
    const check = authAllowListCheck();
    if (check !== undefined) expect(check.name).toBe('local sign-in allow-lists');
  }, 60_000);
});
