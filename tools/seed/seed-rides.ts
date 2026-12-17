// The rides layer of the demo seed (design 02 §14.4, demo script §8; B23 IE1): who sits on which trip, who has asked
// for a seat, and one chat per seat, from supabase/seed/demo-rides.json. Seats are written the way the accept path
// leaves them (request, booking, pickup stop, trip counters; the booking's trigger opens its chat); a pending request
// goes through create_ride_request as the passenger, so the database's own checks apply to it. The demo profile
// comes first, since the request's expiry reads it. Fictitious people only; no coordinate of a home.
import { read } from '../checks/lib/repo.ts';
import { beirutClock, haversineM, pointNamed, type DemoPlan, type PlanTrip } from './seed.ts';

type Point = [number, number];
type Quick =
  'at_pickup' | 'boarded' | 'running_5_late' | 'running_10_late' | 'cant_find_you' | 'on_my_way';
type Line = { from: 'driver' | 'passenger'; text?: string; quick?: Quick; at?: string };

interface RidesData {
  bookings: { trip: string; passenger: string; pickup: string; chat?: Line[] }[];
  requests: { trip: string; passenger: string; pickup: string; note?: string }[];
  chat: Record<'confirmed' | 'completed', Line[]>;
}

export interface PlanMessage {
  from: 'driver' | 'passenger';
  at: string;
  kind: 'text' | 'quick_reply';
  body: string;
  code: Quick | null;
}

export interface PlanBooking {
  key: string;
  id: string;
  requestId: string;
  trip: string;
  passenger: string;
  driver: string;
  status: 'confirmed' | 'completed';
  pickup: { label: string; lon: number; lat: number; seq: number; offsetS: number; etaAt: string };
  confirmedAt: string;
  messages: PlanMessage[];
}

export interface PlanRequest {
  trip: string;
  passenger: string;
  driver: string;
  pickup: { label: string; lon: number; lat: number };
  note: string | null;
}

export interface RidesPlan {
  bookings: PlanBooking[];
  requests: PlanRequest[];
}

const rides = JSON.parse(read('supabase/seed/demo-rides.json')) as RidesData;
const MIN_MS = 60_000;
const HOUR_MS = 3_600_000;

/** The distance along a trip's line, in metres, up to each of its vertices. */
function alongLine(line: readonly Point[]): number[] {
  let sum = 0;
  return line.map((p, i) => (sum += i === 0 ? 0 : haversineM(line[i - 1] ?? p, p)));
}

function vertexOf(t: PlanTrip, label: string): number {
  const [lon, lat] = pointNamed(label);
  const found = t.line.findIndex((p) => p[0] === lon && p[1] === lat);
  if (found < 0) throw new Error(`demo rides: ${t.key} does not pass ${label}`);
  return found;
}

function messagesOf(
  lines: readonly Line[],
  b: {
    first: string;
    label: string;
    time: string;
    confirmedAt: number;
    etaAt: number;
    arrivalAt: number;
  },
): PlanMessage[] {
  let n = 0;
  const timed = lines.map((line) => {
    const at =
      line.at === 'pickup-2'
        ? b.etaAt - 2 * MIN_MS
        : line.at === 'pickup+1'
          ? b.etaAt + MIN_MS
          : line.at === 'arrival'
            ? b.arrivalAt
            : b.confirmedAt + (10 + 7 * n++) * MIN_MS;
    return { line, at };
  });
  return timed
    .sort((x, y) => x.at - y.at)
    .map(({ line, at }): PlanMessage => {
      const body = (line.text ?? line.quick ?? '')
        .replaceAll('{first}', b.first)
        .replaceAll('{pickup}', b.label)
        .replaceAll('{time}', b.time);
      return {
        from: line.from,
        at: new Date(at).toISOString(),
        kind: line.quick === undefined ? 'text' : 'quick_reply',
        body,
        code: line.quick ?? null,
      };
    });
}

/** The rides layer for a reset at `now`, on the trips of `plan`. */
export function ridesPlan(plan: DemoPlan, now: Date): RidesPlan {
  const tripOf = (key: string): PlanTrip => {
    const found = plan.trips.find((t) => t.key === key);
    if (found === undefined) throw new Error(`demo rides: no trip ${key}`);
    return found;
  };
  const firstName = (username: string): string =>
    plan.members.find((m) => m.username === username)?.first ?? username;
  const pickupOf = (t: PlanTrip, label: string) => {
    const at = vertexOf(t, label);
    const vertex = t.line[at] ?? [0, 0];
    const metres = alongLine(t.line)[at] ?? 0;
    const total = alongLine(t.line).at(-1) ?? 1;
    return {
      at,
      lon: vertex[0],
      lat: vertex[1],
      offsetS: Math.round((metres / total) * t.durationS),
    };
  };
  const placed = rides.bookings.map((b) => ({
    ...b,
    t: tripOf(b.trip),
    p: pickupOf(tripOf(b.trip), b.pickup),
  }));
  const bookings = placed.map((b, i): PlanBooking => {
    if (b.t.direction !== 'to_campus') throw new Error(`demo rides: ${b.trip} is not to a campus`);
    const mine = placed.filter((o) => o.trip === b.trip).sort((x, y) => x.p.at - y.p.at);
    const departure = Date.parse(b.t.departureAt);
    const confirmedAt = Math.min(departure - 20 * HOUR_MS, now.getTime() - HOUR_MS);
    const etaAt = departure + b.p.offsetS * 1000;
    const status = b.t.status === 'completed' ? 'completed' : 'confirmed';
    return {
      key: `${b.trip}/${b.passenger}`,
      id: `d3300000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      requestId: `d3100000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      trip: b.trip,
      passenger: b.passenger,
      driver: b.t.driver,
      status,
      pickup: {
        label: b.pickup,
        lon: b.p.lon,
        lat: b.p.lat,
        seq: mine.indexOf(b) + 1,
        offsetS: b.p.offsetS,
        etaAt: new Date(etaAt).toISOString(),
      },
      confirmedAt: new Date(confirmedAt).toISOString(),
      messages: messagesOf(b.chat ?? rides.chat[status], {
        first: firstName(b.passenger),
        label: b.pickup,
        time: beirutClock(new Date(etaAt).toISOString()).time,
        confirmedAt,
        etaAt,
        arrivalAt: Date.parse(b.t.plannedArrivalAt),
      }),
    };
  });
  const requests = rides.requests.map((r): PlanRequest => {
    const t = tripOf(r.trip);
    const [lon, lat] = pointNamed(r.pickup);
    return {
      trip: r.trip,
      passenger: r.passenger,
      driver: t.driver,
      pickup: { label: r.pickup, lon, lat },
      note: r.note ?? null,
    };
  });
  return { bookings, requests };
}

const lit = (value: string | number | null): string =>
  value === null
    ? 'null'
    : typeof value === 'string'
      ? `'${value.replaceAll("'", "''")}'`
      : String(value);
const rows = (list: string[][]): string => list.map((r) => `  (${r.join(', ')})`).join(',\n');

/**
 * The rides layer as SQL. The demo profile and its windows first (03 §1.6's "demo" column: a trip two minutes
 * from now can be asked for and booked, and the Absent, arrival and contest windows fit the jury demo).
 */
export function ridesSql(plan: DemoPlan, now: Date): string {
  const { bookings, requests } = ridesPlan(plan, now);
  const tripId = (key: string): string => lit(plan.trips.find((t) => t.key === key)?.id ?? '');
  const sub = (username: string): string =>
    lit(plan.members.find((m) => m.username === username)?.sub ?? '');
  const done = bookings.filter((b) => b.status === 'completed');
  const perTrip = new Map<string, number>();
  for (const b of bookings) perTrip.set(b.trip, (perTrip.get(b.trip) ?? 0) + 1);
  const arrival = (key: string): string =>
    plan.trips.find((t) => t.key === key)?.plannedArrivalAt ?? '';
  const out: string[] = [];
  out.push(`-- The rides layer (B23 IE1): the demo profile, the seats, the chats, then the pending requests.
update public.app_settings as s set value = v.value::jsonb
from (values
${rows(
  [
    ['profile', '"demo"'],
    ['trip.publish_min_lead', '2'],
    ['trip.min_lead', '2'],
    ['request.expiry_before_departure', '1'],
    ['trip.auto_close_after', '5'],
    ['trip.arrival_reminder_after', '1'],
    ['noshow.absent_after_pickup', '1'],
    ['noshow.driver_report_after_pickup', '1'],
    ['contest.window', '3'],
    ['release.t1_window', '1'],
    ['release.t2_window', '3'],
  ].map(([key, value]) => [lit(key ?? ''), lit(value ?? '')]),
)}
) as v (key, value)
where s.key = v.key;
`);
  out.push(`insert into public.ride_requests (id, kind, trip_id, passenger_id, driver_id, pickup_point, pickup_label, status,
  expires_at, created_at)
select v.id::uuid, 'request', t.id, v.passenger::uuid, t.driver_id, v.pin::extensions.geography, v.label, 'pending',
  t.departure_at - interval '1 minute', v.created::timestamptz
from (values
${rows(
  bookings.map((b) => [
    lit(b.requestId),
    tripId(b.trip),
    sub(b.passenger),
    lit(`SRID=4326;POINT(${String(b.pickup.lon)} ${String(b.pickup.lat)})`),
    lit(b.pickup.label),
    lit(new Date(Date.parse(b.confirmedAt) - 8 * MIN_MS).toISOString()),
  ]),
)}
) as v (id, trip, passenger, pin, label, created)
join public.trips as t on t.id = v.trip::uuid;
`);
  out.push(`insert into public.bookings (id, trip_id, passenger_id, driver_id, ride_request_id, status, pickup_label, pickup_offset_s,
  window_start_at, window_end_at, confirmed_at, edit_seq_seen, leg_duration_s, rules_snapshot)
select v.id::uuid, t.id, v.passenger::uuid, t.driver_id, v.req::uuid, 'confirmed', v.label, v.off::integer, t.departure_at,
  t.window_end_at, v.confirmed::timestamptz, t.edit_seq, t.route_duration_s - v.off::integer, private.rules_snapshot()
from (values
${rows(
  bookings.map((b) => [
    lit(b.id),
    tripId(b.trip),
    sub(b.passenger),
    lit(b.requestId),
    lit(b.pickup.label),
    String(b.pickup.offsetS),
    lit(b.confirmedAt),
  ]),
)}
) as v (id, trip, passenger, req, label, off, confirmed)
join public.trips as t on t.id = v.trip::uuid;
update public.ride_requests as r set status = 'accepted', booking_id = b.id, decided_at = b.confirmed_at + interval '2 minutes'
from public.bookings as b where b.ride_request_id = r.id;
`);
  // The destination makes room, then each pickup takes its place along the line (02 §6.3.4, seq 0..5).
  out.push(
    [...perTrip]
      .map(
        ([key, n]) =>
          `update public.trip_stops set seq = ${String(n + 1)} where trip_id = ${tripId(key)} and kind = 'destination';`,
      )
      .join('\n'),
  );
  out.push(`insert into public.trip_stops (trip_id, seq, kind, owner_id, booking_id, point, label, planned_eta_at, promised_at,
  status)
select b.trip_id, v.seq::smallint, 'pickup', b.passenger_id, b.id, v.pin::extensions.geography, b.pickup_label,
  v.eta::timestamptz, v.eta::timestamptz, case when b.status = 'completed' then 'done' else 'pending' end::public.stop_status
from (values
${rows(
  bookings.map((b) => [
    lit(b.id),
    String(b.pickup.seq),
    lit(`SRID=4326;POINT(${String(b.pickup.lon)} ${String(b.pickup.lat)})`),
    lit(b.pickup.etaAt),
  ]),
)}
) as v (id, seq, pin, eta)
join public.bookings as b on b.id = v.id::uuid;
update public.bookings as b set pickup_stop_id = s.id from public.trip_stops as s where s.booking_id = b.id;
update public.trips as t set seats_booked = v.n, route_version = t.route_version + v.n
from (values
${rows([...perTrip].map(([key, n]) => [tripId(key), String(n)]))}
) as v (id, n) where t.id = v.id::uuid;
`);
  // A past ride: confirmed, then completed the way the trip day leaves it (at the pickup, boarded, completed).
  out.push(`update public.bookings as b set status = 'completed', at_pickup_at = v.pickup::timestamptz,
  boarded_at = v.pickup::timestamptz + interval '1 minute', completed_at = v.done::timestamptz
from (values
${rows(done.map((b) => [lit(b.id), lit(b.pickup.etaAt), lit(arrival(b.trip))]))}
) as v (id, pickup, done) where b.id = v.id::uuid;
`);
  out.push(`update public.conversations as c set opened_at = b.confirmed_at
from public.bookings as b where b.id = c.booking_id;
insert into public.messages (conversation_id, sender_id, kind, body, quick_reply_code, created_at)
select c.id, case when v.sender = 'driver' then c.driver_id else c.passenger_id end, v.kind::public.message_kind, v.body,
  v.code, v.at::timestamptz
from (values
${rows(
  bookings.flatMap((b) =>
    b.messages.map((m) => [
      lit(b.id),
      lit(m.from),
      lit(m.kind),
      lit(m.body),
      lit(m.code),
      lit(m.at),
    ]),
  ),
)}
) as v (booking, sender, kind, body, code, at)
join public.conversations as c on c.booking_id = v.booking::uuid
order by v.at;
update public.conversations as c set last_message_at = m.last, driver_read_at = m.last, passenger_read_at = m.last
from (select conversation_id, max(created_at) as last from public.messages group by conversation_id) as m
where m.conversation_id = c.id;
`);
  // The pending requests go through the RPC as their passenger; the role is put back after the last one.
  out.push(`do $requests$
begin
${requests
  .map(
    (
      r,
    ) => `  perform set_config('request.jwt.claims', '{"sub": "${plan.members.find((m) => m.username === r.passenger)?.sub ?? ''}", "role": "authenticated"}', true);
  set local role authenticated;
  perform public.create_ride_request(${tripId(r.trip)}::uuid, ${String(r.pickup.lat)}, ${String(r.pickup.lon)}, ${lit(r.pickup.label)}, ${lit(r.note)});
  reset role;`,
  )
  .join('\n')}
end
$requests$;
`);
  return out.join('\n');
}
