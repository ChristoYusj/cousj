// B23 parts a1 and a2 against the running local stack (pnpm dev:up; pnpm int:test): the generated demo seed loads
// through the database's own constraints, triggers and grants, gives the rows and states of 02 §14.3–§14.4
// that exist on main, and refuses a database that already holds an account. Everything runs in a
// transaction that is rolled back, so the local database keeps what it had.
import { describe, expect, it } from 'vitest';
import { psql } from '../security/db.ts';
import { demoSql } from './seed.ts';

// The seed is dated from the moment it runs, as `pnpm demo:reset` dates it, since the helpers read its rows
// against the database's own clock (`now()`): a fixed date here ran out when the 7-day suspension it gives
// Tarek ended (Wed 9 Dec 2026, 08:00 UTC), and Tarek read as active.
const NOW = new Date();
const KARIM = '5b000000-0000-4000-8000-000000000001';
const JAD = '5b000000-0000-4000-8000-000000000003';
const YARA = '5b000000-0000-4000-8000-000000000011';
const TAREK = '5b000000-0000-4000-8000-000000000008';

/**
 * Runs the seed on an emptied database inside a rolled-back transaction, then `query` (one JSON value). The
 * trips go first: a database that already holds a demo seed (`pnpm demo:reset`) cannot lose a driver.
 */
function seeded(query: string): unknown {
  const out = psql(`begin;
delete from public.trips;
delete from auth.users;
${demoSql(NOW)}
${query};
rollback;
`);
  return JSON.parse(out.trim().split('\n').at(-1) ?? 'null');
}

describe('the demo seed on the local database', () => {
  it('loads the 40 members and the 22 trips with their stops', () => {
    expect(
      seeded(`select json_build_object(
        'users', (select count(*) from auth.users),
        'identities', (select count(*) from auth.identities where provider = 'keycloak'),
        'profiles', (select count(*) from public.profiles where is_demo),
        'links', (select count(*) from private.identity_links),
        'roles', (select count(*) from public.user_roles),
        'trips', (select count(*) from public.trips),
        'stops', (select count(*) from public.trip_stops),
        'blocks', (select count(*) from public.blocks))`),
    ).toEqual({
      users: 40,
      identities: 40,
      profiles: 40,
      links: 40,
      roles: 2,
      trips: 22,
      stops: 44,
      blocks: 2,
    });
  });

  it("records the cancelled trip's cancel time and that a member cancelled it (B36's trips_cancelled_chk)", () => {
    expect(
      seeded(`select json_agg(json_build_object(
        'at', t.cancelled_at is not null and t.cancelled_at < t.departure_at,
        'by_member', t.cancelled_by = 'member'))
        from public.trips as t where t.status = 'cancelled'`),
    ).toEqual([{ at: true, by_member: true }]);
  });

  it('leaves no NULL in the auth.users text columns GoTrue reads, so a persona can sign in', () => {
    // GoTrue scans these four as strings: a NULL fails every sign-in of the seeded account with
    // "converting NULL to string is unsupported" (found Wed 2 Dec on a demo:reset database).
    expect(
      seeded(`select json_build_object('nulls', (select count(*) from auth.users
        where confirmation_token is null or recovery_token is null or email_change_token_new is null
          or email_change is null))`),
    ).toEqual({ nulls: 0 });
  });

  it('gives the account states and the Verified mark the helpers read', () => {
    expect(
      seeded(`select json_build_object(
        'karim_active', private.is_active_member('${KARIM}'),
        'yara_active', private.is_active_member('${YARA}'),
        'tarek_active', private.is_active_member('${TAREK}'),
        'karim_verified', private.is_verified('${KARIM}'),
        'jad_verified', private.is_verified('${JAD}'))`),
    ).toEqual({
      karim_active: true,
      yara_active: false,
      tarek_active: false,
      karim_verified: true,
      jad_verified: false,
    });
  });

  it('shows Karim his own six trips through RLS, and Jad none of them (no link before B31)', () => {
    const karim = seeded(
      `set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "${KARIM}", "role": "authenticated"}', true);
select json_build_object('n', (select count(*) from public.trips))`,
    );
    expect(karim).toEqual({ n: 6 });
    const jad = seeded(
      `set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "${JAD}", "role": "authenticated"}', true);
select json_build_object('n', (select count(*) from public.trips))`,
    );
    expect(jad).toEqual({ n: 0 });
  });

  it('refuses a second load on a database that already holds accounts', () => {
    expect(() => seeded(`${demoSql(NOW)}\nselect 'null'::json`)).toThrow(/demo seed refused/);
  });
});
