// The faculty rows of the reference seed (supabase/seed.sql, B23 part b2) and the codes each campus hosts in
// docs/design/campuses.json (02 §6.1.9, §14.1). Shared by the seed's static check and the demo plan's test.
// Strict on purpose (review round 1): a row it cannot read fails the read, never drops out of the checks, and
// only a code a campus lists counts as hosted there, not the prose around it.

export interface SeedFaculty {
  code: string;
  name: string;
  kind: string;
  campus: string | null;
  sort: number;
}

const sqlString = "'((?:[^']|'')*)'";
const unquote = (s: string): string => s.replaceAll("''", "'");
const ROW = new RegExp(
  `^\\(${sqlString}, ${sqlString}, ${sqlString}, (?:${sqlString}|null), (\\d+)\\),?$`,
);

/** Every row of seed.sql's faculties insert, one per line; any other line fails the read. */
export function seedFaculties(sql: string): SeedFaculty[] {
  const block =
    /insert into public\.faculties \(([^)]*)\)\s*select[\s\S]*?from \(values\n([\s\S]*?)\n\) as v \(([^)]*)\)/.exec(
      sql,
    );
  if (!block) throw new Error('seed.sql has no insert into public.faculties');
  if (
    block[1] !== 'code, name, kind, campus_id, sort' ||
    block[3] !== 'code, name, kind, campus, sort'
  )
    throw new Error('seed.sql: the faculties insert has other columns');
  return (block[2] ?? '').split('\n').map((line) => {
    const m = ROW.exec(line.trim());
    if (!m) throw new Error(`seed.sql: a faculty row the check cannot read: ${line.trim()}`);
    return {
      code: unquote(m[1] ?? ''),
      name: unquote(m[2] ?? ''),
      kind: unquote(m[3] ?? ''),
      campus: m[4] === undefined ? null : unquote(m[4]),
      sort: Number(m[5]),
    };
  });
}

/**
 * The codes a campus's `faculties_hosted` lists: each item between commas and semicolons once its bracketed
 * qualifier is dropped, when the item is a code alone ("ESIB (preparatory cycle)" is ESIB). "FM institutes ISO"
 * lists ISO, one of FM's institutes; "FGM South Lebanon branch" lists FGM; prose ("doctoral school SHS", "USJ sports centre") lists nothing.
 */
export function hostedCodes(text: string): string[] {
  return text
    .replace(/\([^)]*\)/g, '')
    .split(/[,;]/)
    .map((item) =>
      item
        .trim()
        .replace(/^[A-Z]+ institutes (?=[A-Z])/, '')
        .replace(/^([A-Z][A-Za-z]{1,15}) [A-Z][\w ]* branch$/, '$1'),
    )
    .filter((item) => /^[A-Z][A-Za-z]{1,15}$/.test(item) && /[A-Z].*[A-Z]/.test(item));
}

/** The first campus, in the file's order, that lists the code. */
export function firstHost(
  campuses: readonly { code: string; faculties_hosted: string }[],
  code: string,
): string | undefined {
  return campuses.find((c) => hostedCodes(c.faculties_hosted).includes(code))?.code;
}
