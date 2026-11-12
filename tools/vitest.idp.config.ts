// Vitest for the B07 claim test, the B08a sign-in test and the B09 hook test against the running Keycloak
// (pnpm idp:test; the CI idp job). One sign-in per persona, run one file at a time, so the realm sees no
// burst it would not see from a phone.
import { defineConfig } from 'vitest/config';

const ci = process.env['GITHUB_ACTIONS'] === 'true';

export default defineConfig({
  test: {
    include: ['keycloak/**/*.int.test.ts'],
    // B09: the local allow-lists the auth hooks read (tools/keycloak/auth-gucs.ts).
    globalSetup: ['vitest.idp.setup.ts'],
    reporters: ci ? ['default', 'github-actions'] : ['default'],
    testTimeout: 30_000,
  },
});
