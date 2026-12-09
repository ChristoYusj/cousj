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

/** The faculties table, its schema and its name each quoted or not. */
const NAME = String.raw`(?:"?public"?\s*\.\s*)?"?faculties"?(?![\w"])`;
/**
 * Any statement that writes the faculties table, in any case: an insert, update, delete, merge or copy that names
 * it, or a truncate that lists it anywhere (the targeted check of round 2's fix, R3-F1 and R3-F2).
 */
const WRITE = new RegExp(
  String.raw`\b(?:(?:insert\s+into|update|delete\s+from|merge\s+into|copy)\s+(?:only\s+)?${NAME}|truncate\b[^;]*?${NAME})`,
  'gi',
);
/** The SQL without its comments, so a comment that names a write is not counted as one (R3-F3). */
const withoutComments = (sql: string): string =>
  sql.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/--[^\n]*/g, '');
const SELECT = 'select v.code, v.name, v.kind::public.faculty_kind, c.id, v.sort';
const JOIN = 'left join public.campuses as c on c.code = v.campus;';

/**
 * Every row of seed.sql's faculties insert, one per line; any other line fails the read. The insert must be the
 * only write to the faculties, its select and join as written (review round 2): no row reaches the table past it.
 */
export function seedFaculties(raw: string): SeedFaculty[] {
  // The insert is found in the text without its block comments (R4-F1), so an old copy parked in a /* */ block above
  // the live one is never the one read; a `--` comment on a row stays, and fails the row's read as before.
  const sql = raw.replace(/\/\*[\s\S]*?\*\//g, ' ');
  const statement =
    /insert into public\.faculties \(([^)]*)\)\n([^\n]*)\nfrom \(values\n([\s\S]*?)\n\) as v \(([^)]*)\)\n([^\n]*)/.exec(
      sql,
    );
  if (!statement) throw new Error('seed.sql has no insert into public.faculties');
  if (
    statement[1] !== 'code, name, kind, campus_id, sort' ||
    statement[4] !== 'code, name, kind, campus, sort'
  )
    throw new Error('seed.sql: the faculties insert has other columns');
  if (statement[2] !== SELECT || statement[5] !== JOIN)
    throw new Error(
      'seed.sql: the faculties insert selects or joins otherwise than the check reads it',
    );
  if ((withoutComments(sql).match(WRITE) ?? []).length !== 1)
    throw new Error('seed.sql: the faculties have a write other than the checked insert');
  return (statement[3] ?? '').split('\n').map((line) => {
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
