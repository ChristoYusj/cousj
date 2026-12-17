// The safety layer of the demo seed (design 02 §14.4 "Safety" and "Marks", demo script DS-08 and DS-10; B23 IE2),
// from supabase/seed/demo-safety.json: two absent passengers, three reports and the one contest. Each goes through
// create_report or open_contest as the member who acts, so the database's own checks, evidence snapshot, legal hold
// and audit row apply. The console's take and dismiss need a staff sign-in, so the seed writes what those two
// functions leave, with the same audit rows. Fictitious people only.
import { read } from '../checks/lib/repo.ts';
import { lit, rows, type DemoPlan } from './seed.ts';
import { pickupOn } from './seed-rides.ts';

interface NoShowSpec {
  trip: string;
  passenger: string;
  pickup: string;
  state: 'confirmed' | 'disputed';
  reason?: string;
  note?: string;
}

interface ReportSpec {
  reporter: string;
  member?: string;
  trip?: string;
  category: string;
  source: string;
  include: boolean;
  note: string;
  state: 'open' | 'in_review' | 'dismissed';
  moderator?: string;
  reason?: string;
}

const data = JSON.parse(read('supabase/seed/demo-safety.json')) as {
  noShows: NoShowSpec[];
  reports: ReportSpec[];
};
const HOUR_MS = 3_600_000;

export interface SafetyPlan {
  noShows: (NoShowSpec & { id: string; requestId: string })[];
  reports: (ReportSpec & { requestId: string })[];
}

export function safetyPlan(plan: DemoPlan): SafetyPlan {
  for (const n of data.noShows) {
    if (!plan.trips.some((t) => t.key === n.trip))
      throw new Error(`demo safety: no trip ${n.trip}`);
  }
  return {
    noShows: data.noShows.map((n, i) => ({
      ...n,
      id: `d3300000-0000-4000-8000-${String(101 + i).padStart(12, '0')}`,
      requestId: `d3100000-0000-4000-8000-${String(101 + i).padStart(12, '0')}`,
    })),
    reports: data.reports.map((r, i) => ({
      ...r,
      requestId: `d4300000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
    })),
  };
}

const asMember = (sub: string): string =>
  `  perform set_config('request.jwt.claims', '{"sub": "${sub}", "role": "authenticated"}', true);
  set local role authenticated;`;
// Claims cleared, so a notice is the system's, never the last actor's.
const asSystem = `  reset role;
  perform set_config('request.jwt.claims', '', true);`;

export function safetySql(plan: DemoPlan, now: Date): string {
  const { noShows, reports } = safetyPlan(plan);
  const trip = (key: string) => plan.trips.find((t) => t.key === key);
  const sub = (username: string): string =>
    plan.members.find((m) => m.username === username)?.sub ?? '';
  const seats = noShows.map((n) => {
    const t = trip(n.trip);
    if (t === undefined) throw new Error(`demo safety: no trip ${n.trip}`);
    const p = pickupOn(t, n.pickup);
    const eta = Date.parse(t.departureAt) + p.offsetS * 1000;
    return {
      n,
      t,
      p,
      eta,
      confirmedAt: Math.min(Date.parse(t.departureAt) - 20 * HOUR_MS, now.getTime() - HOUR_MS),
    };
  });
  const out: string[] = [];
  out.push(`-- The absent passengers (B23 IE2): a seat on a past trip, its stop gone back, the driver's « Absent » and the mark.
create temp table demo_absent (id uuid, req uuid, trip uuid, passenger uuid, label text, pin text, off integer,
  confirmed timestamptz, absent timestamptz, state text) on commit drop;
insert into demo_absent values
${rows(
  seats.map(({ n, t, p, eta, confirmedAt }) => [
    lit(n.id),
    lit(n.requestId),
    lit(t.id),
    lit(sub(n.passenger)),
    lit(n.pickup),
    lit(`SRID=4326;POINT(${String(p.lon)} ${String(p.lat)})`),
    String(p.offsetS),
    lit(new Date(confirmedAt).toISOString()),
    lit(new Date(eta + 2 * 60_000).toISOString()),
    lit(n.state),
  ]),
)};
insert into public.ride_requests (id, kind, trip_id, passenger_id, driver_id, pickup_point, pickup_label, status, expires_at,
  created_at)
select v.req, 'request', t.id, v.passenger, t.driver_id, v.pin::extensions.geography, v.label, 'pending',
  t.departure_at - interval '1 minute', v.confirmed - interval '8 minutes'
from demo_absent as v join public.trips as t on t.id = v.trip;
insert into public.bookings (id, trip_id, passenger_id, driver_id, ride_request_id, status, pickup_label, pickup_offset_s,
  window_start_at, window_end_at, confirmed_at, edit_seq_seen, leg_duration_s, rules_snapshot)
select v.id, t.id, v.passenger, t.driver_id, v.req, 'confirmed', v.label, v.off, t.departure_at, t.window_end_at,
  v.confirmed, t.edit_seq, t.route_duration_s - v.off, private.rules_snapshot()
from demo_absent as v join public.trips as t on t.id = v.trip;
update public.ride_requests as r set status = 'accepted', booking_id = b.id, decided_at = b.confirmed_at + interval '2 minutes'
from public.bookings as b where b.ride_request_id = r.id and b.id in (select id from demo_absent);
update public.conversations as c set opened_at = b.confirmed_at from public.bookings as b
where b.id = c.booking_id and b.id in (select id from demo_absent);
update public.bookings as b set status = 'no_show', absent_marked_at = v.absent
from demo_absent as v where b.id = v.id;
insert into public.arrival_events (trip_id, booking_id, kind, source, actor_id, received_at)
select b.trip_id, b.id, 'absent_marked', 'driver_tap', b.driver_id, v.absent from demo_absent as v join public.bookings as b on b.id = v.id;
-- A contested mark is still inside its window, dated from the reset (the demo profile's window is minutes).
insert into public.reliability_events (user_id, role, kind, trip_id, booking_id, status, contest_until, resolved_at, created_at)
select v.passenger, 'passenger', 'no_show', v.trip, v.id,
  case v.state when 'confirmed' then 'confirmed' else 'pending' end::public.reliability_status,
  case v.state when 'confirmed' then v.absent else now() end
    + make_interval(mins => (private.setting('contest.window') #>> '{}')::integer),
  case when v.state = 'confirmed'
    then v.absent + make_interval(mins => (private.setting('contest.window') #>> '{}')::integer) end,
  v.absent
from demo_absent as v;
`);
  const contests = seats.filter(({ n }) => n.state === 'disputed');
  out.push(`do $contests$
begin
${contests
  .map(
    ({ n }, i) => `${asMember(sub(n.passenger))}
  perform public.open_contest(${lit(n.id)}::uuid, 'passenger_no_show', ${lit(n.reason ?? 'other')}, ${lit(n.note ?? null)}, 'd4400000-0000-4000-8000-${String(i + 1).padStart(12, '0')}'::uuid);`,
  )
  .join('\n')}
${asSystem}
end
$contests$;
`);
  out.push(`do $reports$
begin
${reports
  .map((r) => {
    const target = r.trip === undefined ? 'member' : 'trip';
    const id = r.trip === undefined ? sub(r.member ?? '') : (trip(r.trip)?.id ?? '');
    return `${asMember(sub(r.reporter))}
  perform public.create_report(${lit(target)}, ${lit(id)}, ${lit(r.category)}, ${lit(r.source)}, ${lit(r.note)}, ${String(r.include)}, ${lit(r.requestId)}::uuid);`;
  })
  .join('\n')}
${asSystem}
end
$reports$;
`);
  // The console's take and dismiss, as admin_assign_report and admin_dismiss_report leave them.
  const taken = reports.filter((r) => r.state !== 'open');
  const key = (r: ReportSpec): string[] => [
    lit(sub(r.reporter)),
    lit(r.category),
    lit(sub(r.moderator ?? '')),
    lit(r.reason ?? null),
  ];
  out.push(`create temp table demo_triage (reporter uuid, category text, moderator uuid, reason text, state text) on commit drop;
insert into demo_triage values
${rows(taken.map((r) => [...key(r), lit(r.state)]))};
update public.reports as r set status = 'in_review', assigned_to = v.moderator
from demo_triage as v where r.reporter_id = v.reporter and r.category = v.category::public.report_category;
select private.audit(r.assigned_to, 'report.assign', 'report', r.id::text, jsonb_build_object(
  'status', jsonb_build_array('open', 'in_review'), 'assigned_to', jsonb_build_array(null, r.assigned_to)))
from public.reports as r where r.status = 'in_review';
update public.reports as r set status = 'dismissed', closed_by = v.moderator, closed_at = now(), resolution_reason = v.reason
from demo_triage as v
where r.reporter_id = v.reporter and r.category = v.category::public.report_category and v.state = 'dismissed';
select private.audit(r.closed_by, 'report.dismiss', 'report', r.id::text,
  jsonb_build_object('status', jsonb_build_array('in_review', 'dismissed')), r.resolution_reason),
  private.emit('report.closed', r.reporter_id, jsonb_build_object('report_id', r.id), 'report.closed:' || r.id::text)
from public.reports as r where r.status = 'dismissed';
`);
  return out.join('\n');
}
