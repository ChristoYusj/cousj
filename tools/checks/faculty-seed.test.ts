// The faculty rows of the reference seed (supabase/seed.sql, B23 part b2) against their source,
// docs/design/campuses.json (02 §6.1.9, §14.1; DQ-5). Every faculty, school or institute is hosted by the campus
// it names, as campuses.json's `faculties_hosted` lists it; a PSG service names no campus (02 §14.3). The codes keep
// the table's own check, so a code is always safe as the i18n key's suffix (`faculty.<code>`).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './lib/repo.ts';

interface SeedFaculty {
  code: string;
  name: string;
  kind: string;
  campus: string | null;
  sort: number;
}

const sqlString = "'((?:[^']|'')*)'";
const unquote = (s: string): string => s.replaceAll("''", "'");

/** The rows of the faculties insert in seed.sql, parsed field by field. */
function seedFaculties(sql: string): SeedFaculty[] {
  const block =
    /insert into public\.faculties \(([^)]*)\)\s*select[\s\S]*?from \(values([\s\S]*?)\) as v \(([^)]*)\)/.exec(
      sql,
    );
  if (!block) throw new Error('seed.sql has no insert into public.faculties');
  expect(block[1]).toBe('code, name, kind, campus_id, sort');
  expect(block[3]).toBe('code, name, kind, campus, sort');
  const row = new RegExp(
    `\\(${sqlString}, ${sqlString}, ${sqlString}, (?:${sqlString}|null), (\\d+)\\)`,
    'g',
  );
  return [...(block[2] ?? '').matchAll(row)].map((m) => ({
    code: unquote(m[1] ?? ''),
    name: unquote(m[2] ?? ''),
    kind: unquote(m[3] ?? ''),
    campus: m[4] === undefined ? null : unquote(m[4]),
    sort: Number(m[5]),
  }));
}

const source = JSON.parse(readFileSync(join(repoRoot, 'docs/design/campuses.json'), 'utf8')) as {
  campuses: { code: string; faculties_hosted: string }[];
};
const seed = seedFaculties(readFileSync(join(repoRoot, 'supabase/seed.sql'), 'utf8'));
const hosted = (campus: string): string[] =>
  (source.campuses.find((c) => c.code === campus)?.faculties_hosted ?? '').match(/[A-Za-z]+/g) ??
  [];

describe('the faculty seed (02 §6.1.9, §14.1)', () => {
  it('seeds the faculties, schools, institutes and PSG services, each code once, in order', () => {
    const kinds = new Set(seed.map((f) => f.kind));
    expect([...kinds].sort()).toEqual(['faculty', 'institute', 'school', 'service']);
    expect(new Set(seed.map((f) => f.code)).size).toBe(seed.length);
    expect(seed.map((f) => f.sort)).toEqual(seed.map((_, i) => i + 1));
  });

  it.each(seed.map((f) => [f.code, f] as const))('%s keeps the table rules', (_code, f) => {
    expect(f.code).toMatch(/^[A-Z0-9_]{2,16}$/);
    expect(f.name.length).toBeGreaterThan(0);
    expect(f.name.length).toBeLessThanOrEqual(120);
    expect(f.name).toBe(f.name.trim());
    expect(f.name).toMatch(/^[\p{L}\p{N} ,.'&()-]+$/u);
  });

  it.each(seed.filter((f) => f.kind !== 'service').map((f) => [f.code, f] as const))(
    '%s is hosted by the campus it names (campuses.json)',
    (code, f) => {
      expect(f.campus, code).not.toBeNull();
      expect(source.campuses.map((c) => c.code)).toContain(f.campus);
      expect(hosted(f.campus ?? '')).toContain(code);
    },
  );

  it('a PSG service names no campus', () => {
    const services = seed.filter((f) => f.kind === 'service');
    expect(services.map((f) => f.code)).toEqual(['STI', 'FACILITIES']);
    for (const f of services) expect(f.campus, f.code).toBeNull();
  });

  it('every campus with a faculty of its own has one in the seed', () => {
    const own = ['CSM', 'CFDSS', 'CST', 'CSH', 'CIS', 'CZB-TAA'];
    for (const campus of own) {
      expect(
        seed.some((f) => f.campus === campus),
        campus,
      ).toBe(true);
    }
  });
});
