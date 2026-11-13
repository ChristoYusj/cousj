// Vitest for @cousj/api-client (B12). In GitHub Actions it also writes a JUnit report for the unit job's
// artefact (design 09 §5.2), as tools/vitest.config.ts does.
import { defineConfig } from 'vitest/config';

const ci = process.env['GITHUB_ACTIONS'] === 'true';

export default defineConfig({
  test: {
    reporters: ci ? ['default', 'github-actions', 'junit'] : ['default'],
    outputFile: { junit: '../../junit/api-client.xml' },
  },
});
