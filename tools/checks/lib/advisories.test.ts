import { describe, expect, it } from 'vitest';
import { auditIgnore, osvConfigProblems, osvExceptions } from './advisories.ts';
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
  // Round 1 of deepmerge-withdrawn: only a header line starts an entry, never the name inside a comment.
  it('takes no entry from a comment that names the table', () => {
    expect(osvExceptions('# a new entry goes below as [[IgnoredVulns]]\n')).toEqual([]);
    expect(osvExceptions(`# names [[IgnoredVulns]] too\n${TOML}`)).toEqual(osvExceptions(TOML));
  });
});

// Round 1 of deepmerge-withdrawn (both reviewers): osv-scanner also honours a top-level inline key, which
// no header-based check sees, so every line outside a comment must belong to an [[IgnoredVulns]] entry.
describe('osvConfigProblems', () => {
  it('finds nothing in a well-formed file, or in one that holds only comments', () => {
    expect(osvConfigProblems(TOML)).toEqual([]);
    expect(osvConfigProblems('# no entry\n\n# none at all\n')).toEqual([]);
    expect(osvConfigProblems('')).toEqual([]);
  });

  it('refuses an inline IgnoredVulns key, which has no header for the other checks to see', () => {
    const inline =
      '# header\nIgnoredVulns = [{ id = "GHSA-aaaa-bbbb-cccc", ignoreUntil = 2099-01-01, reason = "x" }]\n';
    expect(osvConfigProblems(inline)).toHaveLength(1);
  });

  it('refuses an inline PackageOverrides key: a package-wide ignore has no expiry', () => {
    const inline =
      'PackageOverrides = [{ name = "deepmerge", ecosystem = "npm", ignore = true }]\n';
    expect(osvConfigProblems(inline)).toHaveLength(1);
  });

  it('refuses any other table, and any key inside an entry but id, ignoreUntil and reason', () => {
    expect(
      osvConfigProblems('[[PackageOverrides]]\nname = "deepmerge"\nignore = true\n'),
    ).not.toEqual([]);
    expect(osvConfigProblems(`${TOML}package = "deepmerge"\n`)).toHaveLength(1);
  });

  // Round 2 (the reviewer and /security-review, both cross-checked): a multi-line reason can hold decoy
  // `ignoreUntil` and `reason` lines, which osvExceptions reads, while osv-scanner reads the real keys (or
  // none: no expiry at all). So each line of an entry must be the exact one-line form osvExceptions reads.
  it('refuses a multi-line string, whose lines hide the real expiry from the other checks', () => {
    const basic = `[[IgnoredVulns]]
id = "GHSA-aaaa-bbbb-cccc"
reason = """Development only, never in the app's bundle.
reason = "a decoy reason, long enough for the check"
ignoreUntil = 2026-11-01
id = ok"""
`;
    const literal = `[[IgnoredVulns]]
id = "GHSA-aaaa-bbbb-cccc"
reason = '''
ignoreUntil = 2026-12-03
'''
ignoreUntil = 2099-01-01
`;
    expect(osvConfigProblems(basic)).not.toEqual([]);
    expect(osvConfigProblems(literal)).not.toEqual([]);
  });

  it('refuses a key in any form but the one osvExceptions reads, and a key given twice', () => {
    const entry = (line: string): string =>
      `[[IgnoredVulns]]\nid = "GHSA-aaaa-bbbb-cccc"\nreason = "A reason."\n${line}\n`;
    expect(osvConfigProblems(entry('ignoreUntil = 2026-12-03'))).toEqual([]);
    expect(osvConfigProblems(entry('  ignoreUntil = 2026-12-03'))).toHaveLength(1);
    expect(osvConfigProblems(entry('ignoreUntil = 2026-12-03 # a comment'))).toHaveLength(1);
    expect(osvConfigProblems(entry('ignoreUntil = "2026-12-03"'))).toHaveLength(1);
    expect(osvConfigProblems(entry('reason = "a second reason"'))).toHaveLength(1);
    expect(
      osvConfigProblems(entry('ignoreUntil = 2026-12-03\nignoreUntil = 2099-01-01')),
    ).toHaveLength(1);
  });

  it('reads osv-scanner.toml when no text is given', () => {
    expect(osvConfigProblems()).toEqual(osvConfigProblems(read('osv-scanner.toml')));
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
