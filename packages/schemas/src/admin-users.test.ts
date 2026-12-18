// admin_search_users answer (B41; 06 §9.5). The console draws what is parsed here, so a malformed answer is null
// (a fault, never a half-drawn page); the member role, an e-mail and any key not named are dropped.
import { describe, expect, it } from 'vitest';
import { parseAdminUserSearch } from './admin-users.ts';

const ID = '00000000-0000-4000-8000-0000000000a1';

const search = {
  rows: [
    {
      user_id: ID,
      display_name: 'Rita Nader',
      account_status: 'active',
      staff_roles: ['admin'],
      member_since: '2026-09',
    },
  ],
  more_results: false,
};

describe('parseAdminUserSearch', () => {
  it('keeps the rows with their staff roles and month, and the more_results flag', () => {
    expect(parseAdminUserSearch(search)).toEqual(search);
  });

  it('drops a key it does not name, such as a role or an e-mail', () => {
    const rows = search.rows.map((row) => ({ ...row, badge: 'student', email: 'x@a.test' }));
    expect(parseAdminUserSearch({ ...search, rows })).toEqual(search);
  });

  it.each([
    ['a missing flag', { rows: [] }],
    ['a row without an id', { rows: [{ display_name: 'A' }], more_results: false }],
    [
      'a staff role that is not text',
      { ...search, rows: [{ ...search.rows[0], staff_roles: [1] }] },
    ],
    ['null', null],
  ])('is null on %s', (_name, answer) => {
    expect(parseAdminUserSearch(answer)).toBeNull();
  });
});
