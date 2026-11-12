// The campus rows of the reference seed (supabase/seed.sql, B11a) against their source, docs/design/campuses.json
// (02 §14.1, S0-30). pgTAP checks the seeded database against the seed's own values; this check ties those values
// to the design file, so an edit of a code, a name, a short name, an alias, an address, a reference point or the
// order in campuses.json fails here until the seed follows it (round 1 of the B11a review).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { repoRoot } from './lib/repo.ts';

interface JsonCampus {
  code: string;
  name_en: string;
  short_name: string;
  address: string;
  lat: number;
  lon: number;
  aliases: string[];
  active_default: boolean;
}

interface SeedCampus {
  code: string;
  name: string;
  short_name: string;
  aliases: string[];
  address: string;
  lat: number;
  lon: number;
  active: boolean;
  sort: number;
}

const sqlString = "'((?:[^']|'')*)'";
const unquote = (s: string): string => s.replaceAll("''", "'");

/** The rows of `insert into public.campuses (...) values ...;` in seed.sql, parsed field by field. */
function seedCampuses(sql: string): SeedCampus[] {
  const block = /insert into public\.campuses \(([^)]*)\) values([\s\S]*?\));/.exec(sql);
  if (!block) throw new Error('seed.sql has no insert into public.campuses');
  expect(block[1]).toBe(
    'code, name, short_name, aliases, address, location, geofence, active, sort',
  );
  const row = new RegExp(
    `\\(${sqlString}, ${sqlString}, ${sqlString}, '\\{([^}]*)\\}',\\s*${sqlString},\\s*` +
      `'SRID=4326;POINT\\((-?[\\d.]+) (-?[\\d.]+)\\)',[\\s\\S]*?(true|false), (\\d+)\\)`,
    'g',
  );
  return [...(block[2] ?? '').matchAll(row)].map((m) => ({
    code: unquote(m[1] ?? ''),
    name: unquote(m[2] ?? ''),
    short_name: unquote(m[3] ?? ''),
    aliases: (m[4] ?? '') === '' ? [] : (m[4] ?? '').split(','),
    address: unquote(m[5] ?? ''),
    lon: Number(m[6]),
    lat: Number(m[7]),
    active: m[8] === 'true',
    sort: Number(m[9]),
  }));
}

const source = JSON.parse(readFileSync(join(repoRoot, 'docs/design/campuses.json'), 'utf8')) as {
  campuses: JsonCampus[];
};
const seed = seedCampuses(readFileSync(join(repoRoot, 'supabase/seed.sql'), 'utf8'));

describe('the campus seed follows docs/design/campuses.json', () => {
  it('has one row per campus, in the file order', () => {
    expect(seed.map((c) => c.code)).toEqual(source.campuses.map((c) => c.code));
    expect(seed.map((c) => c.sort)).toEqual(source.campuses.map((_, i) => i + 1));
  });

  it.each(source.campuses.map((c) => [c.code, c] as const))(
    '%s matches its campuses.json entry',
    (code, c) => {
      const row = seed.find((s) => s.code === code);
      expect(row).toEqual({
        code: c.code,
        name: c.name_en,
        short_name: c.short_name,
        aliases: c.aliases,
        address: c.address,
        lat: c.lat,
        lon: c.lon,
        active: c.active_default,
        sort: source.campuses.indexOf(c) + 1,
      });
    },
  );
});
