// B13c: EAS reads the environment variables of a build (GOOGLE_SERVICES_JSON, the EXPO_PUBLIC_* values) from the
// EAS environment its eas.json profile names with `"environment"` (docs.expo.dev/eas/json, read Thu 17 Dec 2026).
// A profile that names none would build without them and push would fail quietly (lib/push.ts: no_token).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

type Profile = { environment?: string; env?: Record<string, string> };

const read = (file: string): string => readFileSync(join(__dirname, '../..', file), 'utf8');
const profiles = (JSON.parse(read('eas.json')) as { build: Record<string, Profile> }).build;

// development builds read `development`; the e2e and staging test builds read `preview`; production, `production`.
const EXPECTED: Record<string, string> = {
  development: 'development',
  e2e: 'preview',
  staging: 'preview',
  production: 'production',
};

describe('eas.json: every build profile names its EAS environment (B13c)', () => {
  it('has exactly the four profiles of design 05 §18', () => {
    expect(Object.keys(profiles).sort()).toEqual(Object.keys(EXPECTED).sort());
  });

  it.each(Object.entries(EXPECTED))(
    'the %s profile reads the %s environment',
    (name, environment) => {
      expect(profiles[name]?.environment).toBe(environment);
    },
  );

  it('keeps each profile on its own APP_ENV', () => {
    for (const name of Object.keys(EXPECTED)) expect(profiles[name]?.env?.APP_ENV).toBe(name);
  });
});

describe('no error-tracking server (the student, 15 Dec 2026)', () => {
  it('the app .env.example names no GlitchTip value', () => {
    expect(read('.env.example')).not.toMatch(/GLITCHTIP/i);
  });
});
