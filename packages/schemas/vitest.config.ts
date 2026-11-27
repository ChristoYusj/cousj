// Vitest for @cousj/schemas (B08b). In GitHub Actions it also writes a JUnit report for the unit job's
// artefact (design 09 §5.2), as tools/vitest.config.ts does. `pnpm test` runs with --coverage and fails below
// 90 % of lines or branches (09 §4.12); tools/ci/gate-wiring.test.ts pins both.
import { defineConfig } from 'vitest/config';

const ci = process.env['GITHUB_ACTIONS'] === 'true';

export default defineConfig({
  test: {
    reporters: ci ? ['default', 'github-actions', 'junit'] : ['default'],
    outputFile: { junit: '../../junit/schemas.xml' },
    coverage: {
      provider: 'v8',
      include: ['**/*.ts'],
      exclude: ['**/*.test.ts', 'vitest*.config.ts'],
      reporter: ['text-summary'],
      reportsDirectory: '../../coverage/schemas',
      thresholds: { lines: 90, branches: 90 },
    },
  },
});
