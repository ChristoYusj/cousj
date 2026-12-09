// The old, loose reader moved here unchanged, to show the review round's red.
export interface SeedFaculty {
  code: string;
  name: string;
  kind: string;
  campus: string | null;
  sort: number;
}

const sqlString = "'((?:[^']|'')*)'";
const unquote = (s: string): string => s.replaceAll("''", "'");

export function seedFaculties(sql: string): SeedFaculty[] {
  const block =
    /insert into public\.faculties \(([^)]*)\)\s*select[\s\S]*?from \(values([\s\S]*?)\) as v \(([^)]*)\)/.exec(
      sql,
    );
  if (!block) throw new Error('seed.sql has no insert into public.faculties');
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

export const hostedCodes = (text: string): string[] => text.match(/[A-Za-z]+/g) ?? [];

export function firstHost(
  campuses: { code: string; faculties_hosted: string }[],
  code: string,
): string | undefined {
  return campuses.find((c) => hostedCodes(c.faculties_hosted).includes(code))?.code;
}
