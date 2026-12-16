// The active campuses (02 §6.2.1; 05 M16, M22): the rows the campus picker reads from the `campuses` table.
// A row keeps the picker's seven fields only; a list with one malformed row is null as a whole, so the picker
// never shows part of a list as if it were all of it.
import { describe, expect, it } from 'vitest';
import { parseCampuses } from './campuses.ts';

const cst = {
  id: '1a2b3c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d',
  code: 'CST',
  name: 'Campus des sciences et technologies',
  short_name: 'CST Mar Roukoz',
  aliases: ['Mar Roukoz'],
  address: 'Mkalles, Mar Roukoz',
  sort: 1,
};

describe('parseCampuses', () => {
  it("reads each row's picker fields, in the server's order", () => {
    const csh = { ...cst, id: '2b3c4d5e-6f7a-4b8c-9d0e-1f2a3b4c5d6e', code: 'CSH', sort: 2 };
    expect(parseCampuses([cst, csh])).toEqual([cst, csh]);
    expect(parseCampuses([])).toEqual([]);
  });

  it('drops the columns the picker does not use', () => {
    const [row] = parseCampuses([{ ...cst, location: 'POINT(35.5 33.8)', active: true }]) ?? [];
    expect(Object.keys(row ?? {}).sort()).toEqual(
      ['address', 'aliases', 'code', 'id', 'name', 'short_name', 'sort'].sort(),
    );
  });

  it('is null when any row is malformed', () => {
    for (const bad of [
      null,
      {},
      [{ ...cst, id: 'cst' }],
      [{ ...cst, code: 'cst' }],
      [{ ...cst, short_name: '' }],
      [{ ...cst, aliases: 'Mar Roukoz' }],
      [{ ...cst, sort: 1.5 }],
      [cst, null],
    ]) {
      expect(parseCampuses(bad)).toBeNull();
    }
  });
});
