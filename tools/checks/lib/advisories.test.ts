import { describe, expect, it } from 'vitest';
import { auditIgnore, osvExceptions } from './advisories.ts';
import { read } from './repo.ts';

const TOML = `# A comment, with id = "GHSA-not-an-entry" inside it
[[IgnoredVulns]]
id = "GHSA-aaaa-bbbb-cccc"
ignoreUntil = 2026-12-03
reason = "The first reason."

[[IgnoredVulns]]
id = "GHSA-dddd-eeee-ffff"
`;

describe('osvExceptions', () => {
  it('reads each [[IgnoredVulns]] entry with its id, expiry and reason', () => {
    expect(osvExceptions(TOML)).toEqual([
      { id: 'GHSA-aaaa-bbbb-cccc', ignoreUntil: '2026-12-03', reason: 'The first reason.' },
      { id: 'GHSA-dddd-eeee-ffff', ignoreUntil: '', reason: '' },
    ]);
  });

  it('reads osv-scanner.toml when no text is given', () => {
    expect(osvExceptions()).toEqual(osvExceptions(read('osv-scanner.toml')));
  });
});

describe('auditIgnore', () => {
  it("reads pnpm's audit.ignore list", () => {
    expect(auditIgnore('audit:\n  ignore:\n    - GHSA-aaaa-bbbb-cccc # why\n')).toEqual([
      'GHSA-aaaa-bbbb-cccc',
    ]);
  });

  it('gives an empty list when there is no audit.ignore', () => {
    expect(auditIgnore('packages:\n  - apps/*\n')).toEqual([]);
    expect(auditIgnore('audit: {}\n')).toEqual([]);
  });

  it('reads pnpm-workspace.yaml when no text is given', () => {
    expect(auditIgnore()).toEqual(auditIgnore(read('pnpm-workspace.yaml')));
  });
});
