// The faculty seed's reader (B23 part b2, review round 1): every row of seed.sql's faculties insert is read, or the
// read fails; and only the codes a campus really lists in campuses.json count as hosted there.
import { describe, expect, it } from 'vitest';
import { firstHost, hostedCodes, seedFaculties } from './faculty-seed.ts';

const insert = (rows: string): string =>
  [
    'insert into public.faculties (code, name, kind, campus_id, sort)',
    'select v.code, v.name, v.kind::public.faculty_kind, c.id, v.sort',
    'from (values',
    rows,
    ') as v (code, name, kind, campus, sort)',
    'left join public.campuses as c on c.code = v.campus;',
  ].join('\n');

describe('seedFaculties', () => {
  it('reads every row, a quoted quote and a null campus included', () => {
    const rows = seedFaculties(
      insert(
        [
          "  ('FM', 'Faculty of Medicine', 'faculty', 'CSM', 1),",
          "  ('ILO', 'Institute of Oriental ''Letters''', 'institute', 'CSH', 2),",
          "  ('STI', 'IT Services', 'service', null, 3)",
        ].join('\n'),
      ),
    );
    expect(rows).toEqual([
      { code: 'FM', name: 'Faculty of Medicine', kind: 'faculty', campus: 'CSM', sort: 1 },
      {
        code: 'ILO',
        name: "Institute of Oriental 'Letters'",
        kind: 'institute',
        campus: 'CSH',
        sort: 2,
      },
      { code: 'STI', name: 'IT Services', kind: 'service', campus: null, sort: 3 },
    ]);
  });

  it.each([
    ['a double space', "  ('ZZ', 'Nowhere',  'faculty', 'CXX', 2)"],
    ['an upper-case NULL', "  ('ZZ', 'Nowhere', 'faculty', NULL, 2)"],
    ['a cast sort', "  ('ZZ', 'Nowhere', 'faculty', 'CSM', 2::smallint)"],
    ['a trailing comment', "  ('ZZ', 'Nowhere', 'faculty', 'CSM', 2) -- later"],
    [
      'two rows on one line',
      "  ('ZZ', 'A', 'faculty', 'CSM', 2), ('ZY', 'B', 'faculty', 'CSM', 3)",
    ],
    ['a row split over two lines', "  ('ZZ', 'Nowhere',\n   'faculty', 'CSM', 2)"],
  ])('fails on a row it cannot read: %s', (_case, extra) => {
    const sql = insert(`  ('FM', 'Faculty of Medicine', 'faculty', 'CSM', 1),\n${extra}`);
    expect(() => seedFaculties(sql)).toThrow(/cannot read/);
  });

  // Review round 2 (R2-F1): the statement is held whole, so no row reaches the table past the reader.
  const one = insert("  ('FM', 'Faculty of Medicine', 'faculty', 'CSM', 1)");
  it.each([
    [
      'a second insert',
      `${one}\ninsert into public.faculties (code, name, kind, campus_id, sort)\nselect 'ESAR', 'X', 'school', c.id, 99 from public.campuses as c where c.code = 'CIS';`,
    ],
    ['an update', `${one}\nupdate public.faculties set campus_id = null where code = 'FM';`],
    ['a delete', `${one}\ndelete from public.faculties where code = 'FM';`],
    ['an upper-case second insert', `${one}\nINSERT INTO public.faculties (code) values ('ZZ');`],
    ['a changed join', one.replace('on c.code = v.campus;', 'on c.short_name = v.campus;')],
    ['a changed select', one.replace('c.id, v.sort', 'null, v.sort')],
    // The targeted check of round 2's fix (R3-F1, R3-F2): a quoted schema, and a truncate of a list.
    [
      'a quoted schema and table',
      `${one}\nupdate "public"."faculties" set campus_id = null where code = 'FM';`,
    ],
    ['a quoted schema', `${one}\ninsert into "public".faculties (code) values ('ZZ');`],
    ['a truncate of a list', `${one}\ntruncate public.campuses, public.faculties;`],
  ])('fails on any other write to the faculties: %s', (_case, sql) => {
    expect(() => seedFaculties(sql)).toThrow(/faculties/);
  });

  it('reads past a comment that names a write (R3-F3)', () => {
    const sql = `-- a later step may update public.faculties or insert into public.faculties\n${one}`;
    expect(seedFaculties(sql).map((f) => f.code)).toEqual(['FM']);
  });

  it('reads the live insert, not an old copy parked in a block comment above it (R4-F1)', () => {
    const old = insert("  ('OLD', 'Old Faculty', 'faculty', 'CSM', 1)");
    const live = insert("  ('FM', 'Faculty of Medicine', 'faculty', 'CSM', 1)");
    expect(
      seedFaculties(`/*
${old}
*/
${live}`).map((f) => f.code),
    ).toEqual(['FM']);
  });

  it('fails when there is no faculties insert, or its columns differ', () => {
    expect(() => seedFaculties('select 1;')).toThrow(/no insert into public\.faculties/);
    expect(() =>
      seedFaculties(
        insert("  ('FM', 'Faculty of Medicine', 'faculty', 'CSM', 1)").replace('sort)', 'rank)'),
      ),
    ).toThrow(/columns/);
  });
});

describe('hostedCodes', () => {
  it('takes each listed code, not the words around it', () => {
    expect(
      hostedCodes(
        'FSE; FM institutes ISO, IPM, IET; Pôle technologie santé labs; USJ sports centre',
      ),
    ).toEqual(['FSE', 'ISO', 'IPM', 'IET']);
    expect(
      hostedCodes(
        'FLSH, FdLT, doctoral school SHS; also CINIA, Institut Confucius, Centre des langues vivantes',
      ),
    ).toEqual(['FLSH', 'FdLT']);
  });

  it('drops a qualifier in brackets, and reads a branch as its code', () => {
    expect(
      hostedCodes(
        'ESIB (preparatory cycle), FS (Data Science, SVT-biochimie), FGM South Lebanon branch',
      ),
    ).toEqual(['ESIB', 'FS', 'FGM']);
    expect(hostedCodes('FDSP, FGM (USJ Business School), IGE')).toEqual(['FDSP', 'FGM', 'IGE']);
  });
});

describe('firstHost', () => {
  const campuses = [
    { code: 'CSM', faculties_hosted: 'FM, FSI' },
    { code: 'CIS', faculties_hosted: 'FSE; FM institutes ISO' },
    { code: 'CZB', faculties_hosted: 'FSI (nursing licence), FS' },
  ];

  it('names the first campus, in the file order, that lists the code', () => {
    expect(firstHost(campuses, 'FSI')).toBe('CSM');
    expect(firstHost(campuses, 'ISO')).toBe('CIS');
    expect(firstHost(campuses, 'FS')).toBe('CZB');
  });

  it('names none for a code no campus lists, or one that only appears in prose', () => {
    expect(firstHost(campuses, 'ZZ')).toBeUndefined();
    expect(
      firstHost([{ code: 'CSH', faculties_hosted: 'FLSH, doctoral school SHS' }], 'SHS'),
    ).toBeUndefined();
  });
});
