// Jest for the app (design 05 §19.1): jest-expo and React Native Testing Library. In GitHub Actions it
// also writes a JUnit report for the unit job's artefact (09 §5.2), as tools/vitest.config.ts does.
// `pnpm test` runs with --coverage and fails below 90 % of the lines of src/lib (05 §19.1).
const ci = process.env.GITHUB_ACTIONS === 'true';

module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/**/*.test.{ts,tsx}'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/android/', '<rootDir>/ios/'],
  // The first render of a suite loads React Native's preset and the coverage instrumentation: over 5 s on
  // CI's 2-core runner (B04b, run 39108689798). A wait, not a weaker assertion.
  testTimeout: 30_000,
  collectCoverageFrom: ['src/lib/**/*.ts', '!src/lib/**/*.test.ts'],
  coverageReporters: ['text-summary'],
  coverageDirectory: '../../coverage/mobile',
  coverageThreshold: { './src/lib/': { lines: 90 } },
  reporters: ci
    ? [
        'default',
        'github-actions',
        ['jest-junit', { outputDirectory: '../../junit', outputName: 'mobile.xml' }],
      ]
    : ['default'],
};
