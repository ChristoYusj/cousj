// The local sign-in allow-lists (B09; 08 §5.1): built from personas.json, checked before they reach SQL.
import { describe, expect, it } from 'vitest';
import { gucStatements, localAuthGucs, readQuery, upToDate, type AuthGucs } from './auth-gucs.ts';
import { FAKE_TENANT } from './realm.ts';

const LOCAL: AuthGucs = {
  'app.auth_allowed_providers': 'keycloak',
  'app.auth_allowed_tids': FAKE_TENANT,
  'app.auth_allowed_email_domains': 'demo.usj.test,net.demo.usj.test',
};

describe('the local allow-lists (08 §5.1, 01 §8.1)', () => {
  it('are keycloak, the fake tenant and both demo domains, from personas.json', () => {
    expect(localAuthGucs()).toEqual(LOCAL);
  });

  it('never allow an edge persona domain (lookalike@usj.edu stays refused by B6)', () => {
    expect(
      localAuthGucs({
        tenant: FAKE_TENANT,
        personas: [
          { email: 'a@demo.usj.test' },
          { email: 'lookalike@usj.edu', refused: 'B6' },
          { email: 'b@NET.demo.usj.test' },
        ],
      })['app.auth_allowed_email_domains'],
    ).toBe('demo.usj.test,net.demo.usj.test');
  });

  it('refuse a tenant other than the fake one, and a domain that is not .test', () => {
    expect(() =>
      localAuthGucs({ tenant: '22222222-2222-4222-8222-222222222222', personas: [] }),
    ).toThrow(/not the fake one/);
    expect(() =>
      localAuthGucs({ tenant: FAKE_TENANT, personas: [{ email: 'a@example.org' }] }),
    ).toThrow(/not a \.test domain/);
    expect(() =>
      localAuthGucs({ tenant: FAKE_TENANT, personas: [{ email: 'no-at-sign' }] }),
    ).toThrow(/not a \.test domain/);
  });
});

describe('the statements', () => {
  it('set the three database settings', () => {
    expect(gucStatements(LOCAL)).toEqual([
      "alter database postgres set app.auth_allowed_providers = 'keycloak';",
      `alter database postgres set app.auth_allowed_tids = '${FAKE_TENANT}';`,
      "alter database postgres set app.auth_allowed_email_domains = 'demo.usj.test,net.demo.usj.test';",
    ]);
  });

  it.each([
    ['app.auth_allowed_providers', "keycloak'; drop table x; --", /keycloak or azure/],
    ['app.auth_allowed_tids', 'not-a-uuid', /UUIDs only/],
    ['app.auth_allowed_email_domains', "demo.usj.test'--", /domains only/],
  ] as const)('refuse a malformed %s', (name, value, error) => {
    expect(() => gucStatements({ ...LOCAL, [name]: value })).toThrow(error);
  });

  it('read back what a new connection sees, and compare it', () => {
    expect(readQuery(LOCAL)).toBe(
      "select coalesce(current_setting('app.auth_allowed_providers', true), '') || E'\\n' || " +
        "coalesce(current_setting('app.auth_allowed_tids', true), '') || E'\\n' || " +
        "coalesce(current_setting('app.auth_allowed_email_domains', true), '');",
    );
    expect(upToDate(LOCAL, `keycloak\r\n${FAKE_TENANT}\r\ndemo.usj.test,net.demo.usj.test\n`)).toBe(
      true,
    );
    expect(upToDate(LOCAL, '\n\n\n')).toBe(false);
    expect(upToDate(LOCAL, `keycloak\n${FAKE_TENANT}\ndemo.usj.test\n`)).toBe(false);
  });
});
