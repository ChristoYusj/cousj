// Jest for the app (design 05 §19.1): jest-expo and React Native Testing Library. In GitHub Actions it
// also writes a JUnit report for the unit job's artefact (09 §5.2), as tools/vitest.config.ts does.
// `pnpm test` runs with --coverage and fails below 90 % of the lines of src/lib (05 §19.1).
const expoPreset = require('jest-expo/jest-preset');

const ci = process.env.GITHUB_ACTIONS === 'true';

// decode-uri-component 0.5.0 (the advisory fix forced under query-string, pnpm-workspace.yaml) is ES
// modules only, so Jest must transform it like the React Native packages jest-expo lists.
const transformIgnorePatterns = expoPreset.transformIgnorePatterns.map((pattern) =>
  pattern.replace('/node_modules/(?!(', '/node_modules/(?!(decode-uri-component|'),
);

module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns,
  testMatch: ['<rootDir>/**/*.test.{ts,tsx}'],
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/android/', '<rootDir>/ios/'],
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
