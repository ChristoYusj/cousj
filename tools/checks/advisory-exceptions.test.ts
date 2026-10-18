// The accepted advisory exceptions (design 08 §18.4; B04b). osv-scanner.toml holds each id with its reason
// and expiry, and blocks again on that date; pnpm-workspace.yaml's audit.ignore lists the same ids, since
// pnpm has no expiry. Nobody may hide an advisory in one list only, or push its review far away.
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { read } from './lib/repo.ts';

interface Entry {
  id: string;
  ignoreUntil: string;
  reason: string;
}

function osvEntries(toml: string): Entry[] {
  return toml
    .split('[[IgnoredVulns]]')
    .slice(1)
    .map((block) => ({
      id: /^id = "([^"]+)"$/m.exec(block)?.[1] ?? '',
      ignoreUntil: /^ignoreUntil = (\d{4}-\d{2}-\d{2})$/m.exec(block)?.[1] ?? '',
      reason: /^reason = "([^"]*)"$/m.exec(block)?.[1] ?? '',
    }));
}

const osv = osvEntries(read('osv-scanner.toml'));
const pnpmIgnore = (parse(read('pnpm-workspace.yaml')) as { audit?: { ignore?: string[] } }).audit
  ?.ignore;

describe('the advisory exceptions (08 §18.4)', () => {
  it('holds only [[IgnoredVulns]] tables: a package-wide ignore would have no expiry (review round 1)', () => {
    const tables = read('osv-scanner.toml').match(/^\s*\[\[?[^\]]+\]\]?/gm) ?? [];
    expect(new Set(tables.map((table) => table.trim()))).toEqual(new Set(['[[IgnoredVulns]]']));
  });

  it('osv-scanner and pnpm audit ignore the same advisories', () => {
    expect(osv.length).toBeGreaterThan(0);
    expect([...(pnpmIgnore ?? [])].sort()).toEqual(osv.map((entry) => entry.id).sort());
  });

  // 08 §18.4 as amended (S0-157): every entry comes back within 30 days, Medium ones too (review round 1).
  it('gives each one a GHSA id, a reason and an expiry at most 31 days away', () => {
    const limit = Date.now() + 31 * 24 * 60 * 60 * 1000;
    for (const entry of osv) {
      expect(entry.id).toMatch(/^GHSA(-[23456789cfghjmpqrvwx]{4}){3}$/);
      expect(entry.reason.length).toBeGreaterThan(20);
      expect(entry.ignoreUntil).not.toBe('');
      expect(Date.parse(entry.ignoreUntil)).toBeLessThanOrEqual(limit);
    }
  });
});
