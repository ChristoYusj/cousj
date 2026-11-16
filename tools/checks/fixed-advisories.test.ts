// Advisories that were accepted as exceptions and are now fixed (design 08 §18.4; the December security
// pass, evidence/deps/osv-december.md). Each one stays fixed: no version in its range comes back into
// pnpm-lock.yaml, and its exception does not come back into osv-scanner.toml or pnpm's audit.ignore.
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { read } from './lib/repo.ts';

type Version = [number, number, number];

function version(text: string): Version | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(text);
  return match === null ? undefined : [Number(match[1]), Number(match[2]), Number(match[3])];
}

function compare(a: Version, b: Version): number {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

interface Fixed {
  id: string;
  name: string;
  /** The range the advisory names, from the GitHub advisory database. */
  affects: (v: Version) => boolean;
}

const FIXED: Fixed[] = [
  // zod < 4.6.6
  { id: 'GHSA-mrhx-c7xc-m3w5', name: 'zod', affects: (v) => compare(v, [4, 6, 6]) < 0 },
  // glob >= 9.0.0, <= 14.0.1
  {
    id: 'GHSA-3g3m-2fjr-6pw4',
    name: 'glob',
    affects: (v) => compare(v, [9, 0, 0]) >= 0 && compare(v, [14, 0, 1]) <= 0,
  },
  // minimatch >= 7.0.0, < 11.0.1
  {
    id: 'GHSA-g3hv-75wg-m249',
    name: 'minimatch',
    affects: (v) => compare(v, [7, 0, 0]) >= 0 && compare(v, [11, 0, 1]) < 0,
  },
];

// The lockfile is large: it is read and parsed once, not once per test.
const lockedKeys = Object.keys(
  (parse(read('pnpm-lock.yaml')) as { packages?: Record<string, unknown> }).packages ?? {},
);

/** Every version of `name` in the lockfile's packages section (keys look like `name@1.2.3`). */
function lockedVersions(name: string): string[] {
  return lockedKeys
    .filter((key) => key.startsWith(`${name}@`))
    .map((key) => key.slice(name.length + 1));
}

const osvIds = [...read('osv-scanner.toml').matchAll(/^id = "([^"]+)"$/gm)].map((m) => m[1]);
const auditIgnore =
  (parse(read('pnpm-workspace.yaml')) as { audit?: { ignore?: string[] } }).audit?.ignore ?? [];

describe('the fixed advisories stay fixed (08 §18.4)', () => {
  for (const advisory of FIXED) {
    it(`${advisory.id}: no ${advisory.name} version in its range is locked`, () => {
      const versions = lockedVersions(advisory.name);
      expect(versions.length).toBeGreaterThan(0);
      const affected = versions.filter((text) => {
        const parsed = version(text);
        return parsed !== undefined && advisory.affects(parsed);
      });
      expect(affected).toEqual([]);
    });

    it(`${advisory.id}: no exception is kept for it`, () => {
      expect(osvIds).not.toContain(advisory.id);
      expect(auditIgnore).not.toContain(advisory.id);
    });
  }
});
