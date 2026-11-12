import { describe, expect, it } from 'vitest';
import { blocking, semgrepArgs } from './semgrep.ts';

const result = (check_id: string, severity: string) => ({
  check_id,
  path: 'tools/x.ts',
  start: { line: 3 },
  extra: { severity, message: 'm' },
});

describe('blocking (design 08 §18.1: block on High or any custom-rule hit)', () => {
  it('blocks ERROR, HIGH and CRITICAL, and any hit of our own rules', () => {
    const report = {
      results: [
        result('javascript.lang.security.audit.code-string-concat', 'ERROR'),
        result('a.high', 'HIGH'),
        result('a.critical', 'CRITICAL'),
        result('a.warning', 'WARNING'),
        result('a.medium', 'MEDIUM'),
        result('security.semgrep.rules.no-phone', 'INFO'),
      ],
      errors: [],
    };
    expect(blocking(report)).toEqual([
      'tools/x.ts:3 ERROR javascript.lang.security.audit.code-string-concat',
      'tools/x.ts:3 HIGH a.high',
      'tools/x.ts:3 CRITICAL a.critical',
      'tools/x.ts:3 INFO security.semgrep.rules.no-phone',
    ]);
  });

  it('blocks a scan error, so a scan that could not run never passes', () => {
    expect(
      blocking({ results: [], errors: [{ level: 'error', message: 'parse failed' }] }),
    ).toEqual(['scan error: parse failed']);
  });

  // B02b review (Codex): a timeout or a parse failure is a warning and the file goes unscanned.
  it('blocks a scan warning too, so a file Semgrep skipped never passes unread', () => {
    expect(
      blocking({
        results: [],
        errors: [{ level: 'warn', message: 'rule timed out in apps/console/src/unsafe.ts' }],
      }),
    ).toEqual(['scan error: rule timed out in apps/console/src/unsafe.ts']);
  });

  it('refuses a report that is not a Semgrep report', () => {
    expect(blocking({})).toEqual(['scan error: no results in the Semgrep report']);
  });
});

describe('semgrepArgs', () => {
  it('runs the four registry packs with metrics off and skips the docs and the design record', () => {
    const args = semgrepArgs().join(' ');
    for (const pack of ['p/typescript', 'p/react', 'p/secrets', 'p/owasp-top-ten']) {
      expect(args).toContain(`--config ${pack}`);
    }
    expect(args).toContain('--metrics=off');
    expect(args).toContain('--exclude=/docs');
    expect(args).toContain('--exclude=/design');
  });

  // B01b review round 2: an inline nosemgrep comment would hide a finding in a file the label never sees.
  it('ignores inline nosemgrep comments, so no finding is hidden in the code', () => {
    expect(semgrepArgs()).toContain('--disable-nosem');
  });
});
