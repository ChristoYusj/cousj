// Vitest for tools/. In GitHub Actions it also writes a JUnit report for the unit job's artefact (design
// 09 §5.2) and keeps Vitest's annotations, which a reporters list would otherwise turn off.
import { defineConfig } from 'vitest/config';

const ci = process.env['GITHUB_ACTIONS'] === 'true';

export default defineConfig({
  test: {
    reporters: ci ? ['default', 'github-actions', 'junit'] : ['default'],
    outputFile: { junit: '../junit/tools.xml' },
  },
});
