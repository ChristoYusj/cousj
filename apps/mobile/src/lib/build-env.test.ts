// getEnv at boot (B08b; decisions log, B04b review round 1): the root layout reads the build's values once,
// through the env parser, and a bad or missing value is an answer, never a crash and never a value shown.
import { readBuildEnv } from './build-env';
import { parseEnv, type AppEnv } from './env';

// The real reader: src/test/jest-setup.ts mocks it for the tests that render the root layout.
jest.unmock('./build-env');

const GOOD = {
  EXPO_PUBLIC_SUPABASE_URL: 'http://api.127.0.0.1.sslip.io:54321',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_0000000000000000',
  EXPO_PUBLIC_GLITCHTIP_DSN: '',
};

const reader = (source: Record<keyof typeof GOOD, unknown>) => (appEnv: AppEnv) =>
  parseEnv(source, appEnv);

describe('readBuildEnv', () => {
  it("answers the build's values and its profile, read from app.config.ts' extra", () => {
    expect(readBuildEnv({ appEnv: 'development' }, reader(GOOD))).toEqual({
      ok: true,
      appEnv: 'development',
      env: {
        supabaseUrl: GOOD.EXPO_PUBLIC_SUPABASE_URL,
        supabasePublishableKey: GOOD.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        glitchtipDsn: undefined,
      },
    });
  });

  it.each([
    ['a missing URL', { ...GOOD, EXPO_PUBLIC_SUPABASE_URL: undefined }, 'development'],
    [
      'a secret key',
      { ...GOOD, EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_0000' },
      'staging',
    ],
    ['plain HTTP outside development', GOOD, 'staging'],
    ['no profile', GOOD, undefined],
  ])('answers not ok, with nothing of the values, for %s', (_label, source, appEnv) => {
    const result = readBuildEnv({ appEnv }, reader(source));
    expect(result).toEqual({ ok: false });
    expect(JSON.stringify(result)).not.toContain('sb_');
  });

  it('answers not ok when the config has no extra at all', () => {
    expect(readBuildEnv(undefined, reader(GOOD))).toEqual({ ok: false });
  });
});
