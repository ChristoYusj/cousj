import { getEnv, parseEnv, type AppEnv } from './env';

const valid = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://api.cousj-staging.example.test',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0000000000000000',
  EXPO_PUBLIC_GLITCHTIP_DSN: '',
};

describe('parseEnv: the public build-time values (05 §18.2, 01 §6.2)', () => {
  it('accepts the three values, with no crash-report DSN', () => {
    expect(parseEnv(valid, 'staging')).toEqual({
      supabaseUrl: 'https://api.cousj-staging.example.test',
      supabasePublishableKey: 'sb_publishable_0000000000000000',
    });
  });

  it('carries no crash-report DSN: the project runs no error-tracking server', () => {
    const withOld = { ...valid, EXPO_PUBLIC_GLITCHTIP_DSN: 'https://key@glitchtip.example.test/1' };
    expect(Object.keys(parseEnv(withOld, 'staging'))).toEqual([
      'supabaseUrl',
      'supabasePublishableKey',
      'idpEndSessionUrl',
    ]);
  });

  it('accepts plain HTTP to the LAN stack in the development build only (01 §5.2.4)', () => {
    const lan = { ...valid, EXPO_PUBLIC_SUPABASE_URL: 'http://api.192.168.1.20.sslip.io:54321' };
    expect(parseEnv(lan, 'development').supabaseUrl).toBe('http://api.192.168.1.20.sslip.io:54321');
    expect(() => parseEnv(lan, 'staging')).toThrow(/EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('refuses a secret key in the app', () => {
    expect(() =>
      parseEnv(
        { ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_0000000000000000' },
        'staging',
      ),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('refuses a missing URL or key', () => {
    expect(() => parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_URL: undefined }, 'staging')).toThrow(
      /EXPO_PUBLIC_SUPABASE_URL/,
    );
    expect(() =>
      parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' }, 'staging'),
    ).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  });

  it('takes an https crash-report DSN when one is set', () => {
    const dsn = 'https://key@glitchtip.example.test/1';
    expect(parseEnv({ ...valid, EXPO_PUBLIC_GLITCHTIP_DSN: dsn }, 'staging').glitchtipDsn).toBe(
      dsn,
    );
    expect(() =>
      parseEnv(
        { ...valid, EXPO_PUBLIC_GLITCHTIP_DSN: 'http://key@glitchtip.example.test/1' },
        'staging',
      ),
    ).toThrow(/EXPO_PUBLIC_GLITCHTIP_DSN/);
  });
});

describe('getEnv: the values of this build', () => {
  it('reads the EXPO_PUBLIC_* values Expo inlines from process.env', () => {
    process.env.EXPO_PUBLIC_SUPABASE_URL = valid.EXPO_PUBLIC_SUPABASE_URL;
    process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = valid.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    process.env.EXPO_PUBLIC_GLITCHTIP_DSN = '';
    expect(getEnv('staging').supabaseUrl).toBe(valid.EXPO_PUBLIC_SUPABASE_URL);
  });
});

describe('review round 1 (Codex)', () => {
  it('refuses credentials in the server URL and a password in the crash-report DSN (finding 4)', () => {
    for (const override of [
      { EXPO_PUBLIC_SUPABASE_URL: 'https://user:secret@api.example.test' },
      { EXPO_PUBLIC_SUPABASE_URL: 'https://user@api.example.test' },
      { EXPO_PUBLIC_GLITCHTIP_DSN: 'https://public:secret@glitchtip.example.test/1' },
    ]) {
      expect(() => parseEnv({ ...valid, ...override }, 'staging')).toThrow(/EXPO_PUBLIC_/);
    }
  });
});

describe('review round 1 (council)', () => {
  it.each([
    ['EXPO_PUBLIC_SUPABASE_URL', 'api.cousj-staging.example.test'],
    ['EXPO_PUBLIC_SUPABASE_URL', ''],
    ['EXPO_PUBLIC_SUPABASE_URL', 'https://api.cousj-staging.example.test:99999'],
    ['EXPO_PUBLIC_GLITCHTIP_DSN', 'https://publickey@glitchtip.example.test:654321/1'],
  ])('names %s and never prints a malformed value (%s)', (name, value) => {
    let message = '';
    try {
      parseEnv({ ...valid, [name]: value }, 'staging');
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toMatch(new RegExp(name));
    if (value !== '') expect(message).not.toContain(value);
  });
});

describe('the build profile is checked with the values (B08b; audit GEMA-16)', () => {
  it.each([['preview'], ['Production'], [''], [undefined], [7]])(
    'names APP_ENV and never prints its value when the profile is %p',
    (profile) => {
      let message = '';
      try {
        parseEnv(valid, profile as AppEnv);
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toMatch(/^Invalid build-time configuration: APP_ENV \(/);
      if (typeof profile === 'string' && profile !== '') expect(message).not.toContain(profile);
    },
  );

  it('names APP_ENV first, with every other wrong value', () => {
    expect(() =>
      parseEnv({ ...valid, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: '' }, 'preview' as AppEnv),
    ).toThrow(/: APP_ENV, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY \(/);
  });

  it.each(['development', 'e2e', 'staging', 'production'] as const)(
    'accepts the profile %s',
    (profile) => {
      expect(parseEnv(valid, profile).supabaseUrl).toBe(valid.EXPO_PUBLIC_SUPABASE_URL);
    },
  );
});

describe("EXPO_PUBLIC_IDP_END_SESSION_URL: the test login server's logout page (B08b; Sat 28 Nov 2026)", () => {
  const END =
    'https://idp.cousj-staging.example.test/realms/usj-dev/protocol/openid-connect/logout';
  const name = 'EXPO_PUBLIC_IDP_END_SESSION_URL';

  it('is optional, and taken when set', () => {
    expect(parseEnv(valid, 'staging').idpEndSessionUrl).toBeUndefined();
    expect(parseEnv({ ...valid, [name]: '' }, 'staging').idpEndSessionUrl).toBeUndefined();
    expect(parseEnv({ ...valid, [name]: END }, 'staging').idpEndSessionUrl).toBe(END);
  });

  it('allows plain HTTP to the LAN Keycloak in the development build only', () => {
    const lan =
      'http://idp.192.168.1.20.sslip.io:8080/realms/usj-dev/protocol/openid-connect/logout';
    expect(parseEnv({ ...valid, [name]: lan }, 'development').idpEndSessionUrl).toBe(lan);
    expect(() => parseEnv({ ...valid, [name]: lan }, 'e2e')).toThrow(new RegExp(name));
  });

  it('is refused in the production build, where Sign out stays in the app (Entra)', () => {
    expect(() => parseEnv({ ...valid, [name]: END }, 'production')).toThrow(new RegExp(name));
    expect(parseEnv({ ...valid, [name]: '' }, 'production').idpEndSessionUrl).toBeUndefined();
  });

  it('refuses credentials and a query of its own, and never prints the value', () => {
    for (const bad of ['https://user:secret@idp.example.test/logout', `${END}?client_id=x`]) {
      let message = '';
      try {
        parseEnv({ ...valid, [name]: bad }, 'staging');
      } catch (error) {
        message = (error as Error).message;
      }
      expect(message).toMatch(new RegExp(name));
      expect(message).not.toContain(bad);
    }
  });

  it('is read from process.env by getEnv', () => {
    process.env.EXPO_PUBLIC_IDP_END_SESSION_URL = END;
    expect(getEnv('staging').idpEndSessionUrl).toBe(END);
    delete process.env.EXPO_PUBLIC_IDP_END_SESSION_URL;
  });
});
