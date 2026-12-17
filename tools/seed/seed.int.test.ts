// B23 parts a1, a2 and IE1 against the running local stack (pnpm dev:up; pnpm int:test): the generated demo seed loads
// through the database's own constraints, triggers and grants, gives the rows and states of 02 §14.3–§14.4
// that exist on main, and refuses a database that already holds an account. Everything runs in a
// transaction that is rolled back, so the local database keeps what it had.
import { describe, expect, it } from 'vitest';
import { psql } from '../security/db.ts';
import { demoSql } from './seed.ts';

// The seed is dated from the moment it runs, as `pnpm demo:reset` dates it, since the helpers read its rows
// against the database's own clock (`now()`): a fixed date here ran out when the 7-day suspension it gives
// Tarek ended (Wed 9 Dec 2026, 08:00 UTC), and Tarek read as active.
const KARIM = '5b000000-0000-4000-8000-000000000001';
const JAD = '5b000000-0000-4000-8000-000000000003';
const YARA = '5b000000-0000-4000-8000-000000000011';
const TAREK = '5b000000-0000-4000-8000-000000000008';
const MAYA = '5b000000-0000-4000-8000-000000000002';
const LEA = '5b000000-0000-4000-8000-000000000009';
const RAMI = '5b000000-0000-4000-8000-000000000018';
const FIND01_DRIVER = '5b000000-0000-4000-8000-000000000016';
const TODAY = 'd2300000-0000-4000-8000-000000000003';
const T1 = 'a2800000-0000-4000-8000-000000000001';
const MAYA_RIDE = 'd2300000-0000-4000-8000-000000000016';
const CSH_TRIP = 'd2300000-0000-4000-8000-000000000006';

/**
 * Runs the seed on an emptied database inside a rolled-back transaction, then `query` (one JSON value). The
 * requests, seats and trips go first: a database that already holds a demo seed (`pnpm demo:reset`) cannot lose a driver.
 */
function seeded(query: string): unknown {
  // Dated per call: today's trip departs 220 s after the reset, so a reset instant fixed at load would be stale.
  const now = new Date();
  const out = psql(`begin;
delete from public.ride_requests;
delete from public.bookings;
delete from public.trips;
delete from auth.users;
${demoSql(now)}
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
        -- the 22 one-off trips; the series' own occurrences (IE2) depend on the day of the reset and are counted below
        'trips', (select count(*) from public.trips where series_id is null),
        'stops', (select count(*) from public.trip_stops as s join public.trips as t on t.id = s.trip_id
                  where t.series_id is null),
        'blocks', (select count(*) from public.blocks))`),
    ).toEqual({
      users: 40,
      identities: 40,
      profiles: 40,
      links: 40,
      roles: 2,
      trips: 22,
      stops: 57,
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

  it('shows Karim his own six trips through RLS, and Jad only T1, the trip he has asked a seat on', () => {
    const karim = seeded(
      `set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "${KARIM}", "role": "authenticated"}', true);
select json_build_object('n', (select count(*) from public.trips where series_id is null))`,
    );
    expect(karim).toEqual({ n: 6 });
    const jad = seeded(
      `set local role authenticated;
select set_config('request.jwt.claims', '{"sub": "${JAD}", "role": "authenticated"}', true);
select json_build_object('n', (select count(*) from public.trips), 'only', (select min(id::text) from public.trips))`,
    );
    expect(jad).toEqual({ n: 1, only: T1 });
  });

  it('refuses a second load on a database that already holds accounts', () => {
    expect(() => seeded(`${demoSql(new Date())}\nselect 'null'::json`)).toThrow(
      /demo seed refused/,
    );
  });

  it('seeds the rides: 13 seats (7 upcoming, 6 completed), 6 pending requests, one chat per seat', () => {
    expect(
      seeded(`select json_build_object(
        'confirmed', (select count(*) from public.bookings where status = 'confirmed'),
        'completed', (select count(*) from public.bookings where status = 'completed'),
        'pending', (select count(*) from public.ride_requests where status = 'pending'),
        'accepted', (select count(*) from public.ride_requests where status = 'accepted' and booking_id is not null),
        'chats', (select count(*) from public.conversations),
        'quiet', (select count(*) from public.conversations as c join public.bookings as b on b.id = c.booking_id
                  where b.status not in ('no_show', 'disputed') and (select count(*) from public.messages where conversation_id = c.id) < 3),
        'future', (select count(*) from public.messages where created_at > now()),
        'seats_ok', (select bool_and(t.seats_booked = (select count(*) from public.bookings as b
                       where b.trip_id = t.id and b.status in ('confirmed', 'boarded'))) from public.trips as t),
        'open_done_stops', (select count(*) from public.trip_stops as s join public.bookings as b on b.id = s.booking_id
                            where b.status = 'completed' and s.status <> 'done'),
        'unsourced', (select count(*) from public.bookings where status = 'completed' and arrival_source is null))`),
    ).toEqual({
      confirmed: 7,
      completed: 6,
      pending: 6,
      accepted: 15, // the 13 seats and the 2 absent passengers of IE2
      chats: 15,
      quiet: 0,
      future: 0,
      seats_ok: true,
      open_done_stops: 0,
      unsourced: 0,
    });
  });

  it('DS-02 and DS-03: the demo profile, no upcoming Monday trip for Karim, no completed drive for the find-01 driver', () => {
    expect(
      seeded(`select json_build_object(
        'profile', (select value #>> '{}' from public.app_settings where key = 'profile'),
        'lead', (select value #>> '{}' from public.app_settings where key = 'trip.publish_min_lead'),
        'expiry', (select value #>> '{}' from public.app_settings where key = 'request.expiry_before_departure'),
        'find01_done', (select count(*) from public.trips
                        where driver_id = '${FIND01_DRIVER}' and status = 'completed'),
        'mondays', (select count(*) from public.trips
                    where driver_id = '${KARIM}' and status = 'scheduled' and direction = 'to_campus' and extract(isodow from departure_at at time zone 'Asia/Beirut') = 1))`),
    ).toEqual({ profile: 'demo', lead: '2', expiry: '1', find01_done: 0, mondays: 0 });
  });

  it('DS-04: Karim has two pending requests, Léa’s and Jad’s, both on T1', () => {
    expect(
      seeded(`select json_build_object(
        'who', (select json_agg(r.passenger_id::text order by r.passenger_id) from public.ride_requests as r
                where r.driver_id = '${KARIM}' and r.status = 'pending'),
        'trips', (select json_agg(distinct r.trip_id::text) from public.ride_requests as r
                  where r.driver_id = '${KARIM}' and r.status = 'pending'))`),
    ).toEqual({ who: [JAD, LEA], trips: [T1] });
  });

  it('DS-05: Maya and Karim have a chat on T1 and on today’s trip', () => {
    expect(
      seeded(`select json_build_object('trips', (select json_agg(c.trip_id::text order by c.trip_id)
        from public.conversations as c where c.driver_id = '${KARIM}' and c.passenger_id = '${MAYA}'
          and c.trip_id in ('${T1}', '${TODAY}')))`),
    ).toEqual({ trips: [T1, TODAY] });
  });

  it('DS-06: a Wednesday trip to CSH passes within 3 km of Kaslik exit and arrives by its promise', () => {
    expect(
      seeded(`select json_build_object(
        'wednesday', extract(isodow from t.departure_at at time zone 'Asia/Beirut') = 3,
        'campus', c.code,
        'near', extensions.st_dwithin(t.route_line, h.home_pin, 3000),
        'in_time', t.planned_arrival_at <= t.latest_arrival_at)
        from public.trips as t
        join public.campuses as c on c.id = t.campus_id
        join public.trips as h on h.id = '${T1}'
        where t.id = '${CSH_TRIP}'`),
    ).toEqual({ wednesday: true, campus: 'CSH', near: true, in_time: true });
  });

  it('DS-07: Maya holds one seat on today’s trip, picked up first at Kaslik exit, and the trip arrives in time', () => {
    expect(
      seeded(`select json_build_array(b.status, b.pickup_label, t.seats_booked, s.label, s.seq,
        t.planned_arrival_at <= t.latest_arrival_at, t.departure_at > now())
        from public.bookings as b join public.trips as t on t.id = b.trip_id
        join public.trip_stops as s on s.id = b.pickup_stop_id
        where b.trip_id = '${TODAY}' and b.passenger_id = '${MAYA}'`),
    ).toEqual(['confirmed', 'Kaslik exit', 1, 'Kaslik exit', 1, true, true]);
  });

  it('DS-08: Maya’s completed ride with a generated driver has a driver message that asks for cash', () => {
    expect(
      seeded(`select json_build_object(
        'driver', t.driver_id::text, 'status', b.status,
        'cash', (select count(*) from public.messages as m join public.conversations as c on c.id = m.conversation_id
                 where c.booking_id = b.id and m.sender_id = b.driver_id and m.body ilike '%cash%'))
        from public.bookings as b join public.trips as t on t.id = b.trip_id
        where b.trip_id = '${MAYA_RIDE}' and b.passenger_id = '${MAYA}'`),
    ).toEqual({ driver: RAMI, status: 'completed', cash: 1 });
  });

  it('IE2 series: Karim’s S1 and his return are made by the job, none on a Monday morning, none clashing', () => {
    // Which weekdays fall in the 7-day horizon, and which a clash with T1, T2 or today's trip skips, depends on the
    // day of the reset: the test holds for any of them.
    expect(
      seeded(`select json_build_object(
        'series', (select count(*) from public.trip_series where status = 'active'),
        'made', (select count(*) from public.trips where series_id is not null) > 10,
        's1_off_days', (select count(*) from public.trips as t join public.trip_series as s on s.id = t.series_id
                        where (s.driver_id = '${KARIM}' and s.direction = 'to_campus'
                              and extract(isodow from t.departure_at at time zone 'Asia/Beirut') not in (2, 3, 4, 5))),
        's1_off_time', (select count(*) from public.trips as t join public.trip_series as s on s.id = t.series_id
                        where s.driver_id = '${KARIM}' and s.direction = 'to_campus'
                          and (t.departure_at at time zone 'Asia/Beirut')::time <> '07:25'),
        'return_time', (select json_agg(distinct (t.departure_at at time zone 'Asia/Beirut')::time::text)
                        from public.trips as t join public.trip_series as s on s.id = t.series_id
                        where s.driver_id = '${KARIM}' and s.direction = 'from_campus'),
        'mondays', (select count(*) from public.trips
                    where driver_id = '${KARIM}' and status = 'scheduled' and direction = 'to_campus'
                      and extract(isodow from departure_at at time zone 'Asia/Beirut') = 1),
        'routed', (select bool_and(route_status = 'ready' and route_line is not null) from public.trips
                   where series_id is not null),
        -- at least one run: the database's own hourly job (pg_cron, at :05) may add a committed row beside the seed's
        'job_ran', (select count(*) >= 1 from private.job_runs where job = 'materialise-series'),
        'job_errors', (select count(*) from private.job_runs where job = 'materialise-series' and error is not null),
        'clash', (select count(*) from public.trips as a join public.trips as b
                  on a.driver_id = b.driver_id and a.id < b.id and a.status <> 'cancelled' and b.status <> 'cancelled'
                  and tstzrange(a.departure_at, a.window_end_at) && tstzrange(b.departure_at, b.window_end_at)))`),
    ).toEqual({
      series: 6,
      made: true,
      s1_off_days: 0,
      s1_off_time: 0,
      return_time: ['17:30:00'],
      mondays: 0,
      routed: true,
      job_ran: true,
      job_errors: 0,
      clash: 0,
    });
  });

  it('IE2 consents: every seeded driver holds the current live-location notice, so the series and Start trip can run', () => {
    expect(
      seeded(`select json_build_object(
        'drivers', (select count(distinct driver_id) from public.trips),
        'with_consent', (select count(distinct t.driver_id) from public.trips as t
                         where private.has_consent(t.driver_id, 'live_location', private.consent_version('live_location'))),
        'karim', private.has_consent('${KARIM}', 'live_location', 'live_location@v2'))`),
    ).toMatchObject({ karim: true, with_consent: 16 });
  });

  it('IE2 reports: one open cash complaint with its chat, RP1 and one more in review for Lina, one dismissed; none on Maya’s past driver', () => {
    expect(
      seeded(`select json_build_object(
        'by_state', (select json_object_agg(status, n) from (select status, count(*) as n from public.reports group by 1) as x),
        'cash', (select r.evidence -> 'messages' @> '[{"sender": "target"}]'::jsonb and exists (
                   select 1 from jsonb_array_elements(r.evidence -> 'messages') as m where m ->> 'body' ilike '%cash%')
                 from public.reports as r where r.category = 'asked_for_cash_or_fare'),
        'held', (select count(*) from public.conversations where legal_hold),
        'review_to_lina', (select count(*) from public.reports as r join public.profiles as p on p.id = r.assigned_to
                           where r.status = 'in_review' and p.first_name = 'Lina'),
        'closed_ok', (select bool_and(closed_by is not null and resolution_reason is not null)
                      from public.reports where status = 'dismissed'),
        'about_us', (select count(*) from public.reports where target_user_id in ('${KARIM}', '${MAYA}') or reporter_id = '${MAYA}'), -- RP1 only
        'about_rami', (select count(*) from public.reports where target_user_id = '${RAMI}'),
        'audited', (select count(*) from private.audit_log where action in ('report.create', 'report.assign', 'report.dismiss')))`),
    ).toEqual({
      by_state: { open: 1, in_review: 2, dismissed: 1 },
      cash: true,
      held: 4,
      review_to_lina: 2,
      closed_ok: true,
      about_us: 1,
      about_rami: 0,
      audited: 8,
    });
  });

  it('IE2 dispute: one open passenger no-show contest, with its reason, the booking disputed and the mark frozen', () => {
    expect(
      seeded(`select json_build_object(
        'disputes', (select json_agg(json_build_object('subject', d.subject, 'status', d.status, 'reason', d.reason_code,
                      'role', d.opened_role, 'booking', b.status, 'mark', r.status, 'open', d.window_ends_at > now()))
                     from public.disputes as d join public.bookings as b on b.id = d.booking_id
                     join public.reliability_events as r on r.id = d.reliability_event_id),
        'confirmed_mark', (select json_agg(json_build_object('user', user_id::text, 'booking', b.status))
                           from public.reliability_events as r join public.bookings as b on b.id = r.booking_id
                           where r.kind = 'no_show' and r.status = 'confirmed'),
        'lea_verified', private.is_verified('${LEA}'),
        'invariants', (select private.job_core_invariants(now())))`),
    ).toEqual({
      disputes: [
        {
          subject: 'passenger_no_show',
          status: 'open',
          reason: 'other_side_absent',
          role: 'passenger',
          booking: 'disputed',
          mark: 'disputed',
          open: true,
        },
      ],
      confirmed_mark: [{ user: LEA, booking: 'no_show' }],
      lea_verified: true,
      invariants: 0,
    });
  });
});
