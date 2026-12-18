// The console's build-time values (design 06 AC-5, §7.2; 01 class C1): zod-validated at start-up. A wrong
// value stops the console with the variable's name, never its value (R-1: only the publishable key).
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { mergeRuntimeConfig, parseConfig, type RawEnv } from './config';

const LOCAL: RawEnv = {
  VITE_API_URL: 'http://127.0.0.1:54321',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0000000000000000',
  VITE_APP_ENV: 'local',
  VITE_IDP_END_SESSION_URLS: '',
};

describe('parseConfig (design 06 §7.2)', () => {
  it('accepts the local values, with no end-session URL', () => {
    expect(parseConfig(LOCAL)).toEqual({
      apiUrl: 'http://127.0.0.1:54321',
      publishableKey: 'sb_publishable_0000000000000000',
      appEnv: 'local',
      idpEndSessionUrls: {},
    });
  });

  it('reads the end-session URLs as the JSON object of 06 §4.4', () => {
    const urls = {
      keycloak: 'https://idp.cousj-staging.test/realms/usj-dev/protocol/openid-connect/logout',
      azure:
        'https://login.microsoftonline.com/00000000-0000-4000-8000-000000000000/oauth2/v2.0/logout',
    };
    const config = parseConfig({
      ...LOCAL,
      VITE_API_URL: 'https://api.cousj-staging.test',
      VITE_APP_ENV: 'staging',
      VITE_IDP_END_SESSION_URLS: JSON.stringify(urls),
    });
    expect(config.appEnv).toBe('staging');
    expect(config.idpEndSessionUrls).toEqual(urls);
  });

  it.each([
    ['a missing API URL', { VITE_API_URL: undefined }, 'VITE_API_URL'],
    ['an API URL that is no URL', { VITE_API_URL: 'api' }, 'VITE_API_URL'],
    ['an API URL with credentials', { VITE_API_URL: 'https://u:p@api.cousj.test' }, 'VITE_API_URL'],
    ['an unknown environment', { VITE_APP_ENV: 'demo' }, 'VITE_APP_ENV'],
    [
      'an empty publishable key',
      { VITE_SUPABASE_PUBLISHABLE_KEY: '' },
      'VITE_SUPABASE_PUBLISHABLE_KEY',
    ],
    [
      'end-session URLs that are no JSON',
      { VITE_IDP_END_SESSION_URLS: '{' },
      'VITE_IDP_END_SESSION_URLS',
    ],
    [
      'an end-session provider 06 §4.4 does not name',
      { VITE_IDP_END_SESSION_URLS: '{"google":"https://accounts.example.test/logout"}' },
      'VITE_IDP_END_SESSION_URLS',
    ],
  ])('refuses %s, naming the variable', (_case, change, name) => {
    expect(() => parseConfig({ ...LOCAL, ...change })).toThrow(name);
  });

  it.each([
    ['a secret key', 'sb_secret_0000000000000000'],
    ['a legacy service_role JWT', 'eyJhbGciOiJIUzI1NiJ9.e30.x'],
  ])('refuses %s in place of the publishable key, without printing it (R-1)', (_case, value) => {
    const run = (): unknown => parseConfig({ ...LOCAL, VITE_SUPABASE_PUBLISHABLE_KEY: value });
    expect(run).toThrow('VITE_SUPABASE_PUBLISHABLE_KEY');
    expect(run).not.toThrow(value);
  });

  it('refuses a plain-HTTP API outside the local environment (01 §5.2.4)', () => {
    expect(() =>
      parseConfig({ ...LOCAL, VITE_APP_ENV: 'production', VITE_API_URL: 'http://api.cousj.test' }),
    ).toThrow('VITE_API_URL');
  });
});

describe('parseConfig, review round 1', () => {
  // Zod 4 probes for eval with Function('') to JIT-compile object parsers. The console's CSP has no
  // 'unsafe-eval' (06 §6.2), so the browser reports that probe as a CSP violation on every start, even
  // though zod catches the error, and console-e2e's "0 CSP violations" gate would fail (finding 1).
  it('turns zod JIT off, so no eval breaks the strict CSP (06 §6.2)', () => {
    expect(z.config().jitless).toBe(true);
  });
});

describe('mergeRuntimeConfig: the host writes /config.js at deploy (06 §7.2; B18c)', () => {
  const BUILD: RawEnv = {
    VITE_API_URL: 'http://127.0.0.1:54321',
    VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0000000000000000',
    VITE_APP_ENV: 'local',
    VITE_IDP_END_SESSION_URLS: '',
  };
  const RUNTIME = {
    apiUrl: 'https://api.cousj-staging.test',
    publishableKey: 'sb_publishable_1111111111111111',
    appEnv: 'staging',
    idpEndSessionUrls: {
      keycloak: 'https://idp.cousj-staging.test/realms/usj-dev/protocol/openid-connect/logout',
    },
  };

  it('keeps the build values when the host wrote nothing (local runs, tests, the stub file)', () => {
    expect(mergeRuntimeConfig(BUILD, undefined)).toEqual(BUILD);
    expect(mergeRuntimeConfig(BUILD, {})).toEqual(BUILD);
  });

  it('lets the host values win, every one of them, and the end-session URLs become the JSON of 06 §4.4', () => {
    const merged = mergeRuntimeConfig(BUILD, RUNTIME);
    expect(merged.VITE_API_URL).toBe(RUNTIME.apiUrl);
    expect(merged.VITE_SUPABASE_PUBLISHABLE_KEY).toBe(RUNTIME.publishableKey);
    expect(merged.VITE_APP_ENV).toBe('staging');
    expect(JSON.parse(merged.VITE_IDP_END_SESSION_URLS ?? '')).toEqual(RUNTIME.idpEndSessionUrls);
    expect(parseConfig(merged).appEnv).toBe('staging');
  });

  it('needs no build value at all: a build made with no VITE_* starts from the host values alone', () => {
    const empty: RawEnv = {
      VITE_API_URL: undefined,
      VITE_SUPABASE_PUBLISHABLE_KEY: undefined,
      VITE_APP_ENV: undefined,
      VITE_IDP_END_SESSION_URLS: undefined,
    };
    expect(parseConfig(mergeRuntimeConfig(empty, RUNTIME)).apiUrl).toBe(RUNTIME.apiUrl);
  });

  it('falls back per value, and ignores anything that is not a string or a plain object', () => {
    const merged = mergeRuntimeConfig(BUILD, {
      apiUrl: 42,
      publishableKey: '',
      appEnv: ['staging'],
      idpEndSessionUrls: 'x',
    });
    expect(merged).toEqual(BUILD);
    expect(mergeRuntimeConfig(BUILD, 'config')).toEqual(BUILD);
    expect(mergeRuntimeConfig(BUILD, null)).toEqual(BUILD);
  });

  it('still validates what the host wrote: a bad value stops the console, naming the variable (R-1)', () => {
    const bad = mergeRuntimeConfig(BUILD, {
      ...RUNTIME,
      publishableKey: 'sb_secret_0000000000000000',
    });
    expect(() => parseConfig(bad)).toThrow('VITE_SUPABASE_PUBLISHABLE_KEY');
    const plain = mergeRuntimeConfig(BUILD, {
      ...RUNTIME,
      apiUrl: 'http://api.cousj-staging.test',
    });
    expect(() => parseConfig(plain)).toThrow('VITE_API_URL');
  });
});
