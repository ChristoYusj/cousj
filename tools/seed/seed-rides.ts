// The rides layer of the demo seed (design 02 §14.4, demo script §8; B23 IE1): who sits on which trip, who has asked
// for a seat, and one chat per seat, from supabase/seed/demo-rides.json. Seats are written the way the accept path
// leaves them (the booking's trigger opens its chat); a pending request goes through create_ride_request as the
// passenger, so the database's own checks apply. The demo profile comes first. Fictitious people only.
import { read } from '../checks/lib/repo.ts';
import {
  beirutClock,
  haversineM,
  lit,
  pointNamed,
  rows,
  type DemoPlan,
  type PlanTrip,
} from './seed.ts';

type Point = [number, number];
type Quick =
  'at_pickup' | 'boarded' | 'running_5_late' | 'running_10_late' | 'cant_find_you' | 'on_my_way';
type Line = { from: 'driver' | 'passenger'; text?: string; quick?: Quick; at: string };

interface RidesData {
  settings: Record<string, string | number>;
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
  id: string;
  requestId: string;
  trip: string;
  passenger: string;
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

/** A named point of a trip's own line as a pickup: the vertex, and the seconds from the start to reach it. */
export function pickupOn(t: PlanTrip, label: string) {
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
}

/** A message's time: c (the seat's confirmation), e (its pickup time) or a (the trip's arrival), plus or minus minutes. */
function messagesOf(
  lines: readonly Line[],
  base: Record<string, number>,
  text: Record<string, string>,
): PlanMessage[] {
  const at = (line: Line): number => {
    const [, from, sign, minutes] = /^([cea])([+-])(\d+)$/.exec(line.at) ?? [];
    return (base[from ?? ''] ?? Number.NaN) + (sign === '-' ? -1 : 1) * Number(minutes) * MIN_MS;
  };
  return [...lines]
    .sort((x, y) => at(x) - at(y))
    .map((line): PlanMessage => ({
      from: line.from,
      at: new Date(at(line)).toISOString(), // an unknown base is NaN, and throws here
      kind: line.quick === undefined ? 'text' : 'quick_reply',
      body: Object.entries(text).reduce(
        (out, [key, value]) => out.replaceAll(`{${key}}`, value),
        line.text ?? line.quick ?? '',
      ),
      code: line.quick ?? null,
    }));
}

export function ridesPlan(plan: DemoPlan, now: Date): RidesPlan {
  const tripOf = (key: string): PlanTrip => {
    const found = plan.trips.find((t) => t.key === key);
    if (found === undefined) throw new Error(`demo rides: no trip ${key}`);
    return found;
  };
  const firstName = (username: string): string =>
    plan.members.find((m) => m.username === username)?.first ?? username;
  const pickupOf = pickupOn;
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
      id: `d3300000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      requestId: `d3100000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`,
      trip: b.trip,
      passenger: b.passenger,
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
      messages: messagesOf(
        b.chat ?? rides.chat[status],
        { c: confirmedAt, e: etaAt, a: Date.parse(b.t.plannedArrivalAt) },
        {
          first: firstName(b.passenger),
          pickup: b.pickup,
          time: beirutClock(new Date(etaAt).toISOString()).time,
        },
      ),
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
${rows(Object.entries(rides.settings).map(([key, value]) => [lit(key), lit(JSON.stringify(value))]))}
) as v (key, value)
where s.key = v.key;
`);
  out.push(`create temp table demo_seats (id uuid, req uuid, trip uuid, passenger uuid, label text, pin text, off integer,
  seq smallint, confirmed timestamptz, eta timestamptz) on commit drop;
insert into demo_seats values
${rows(
  bookings.map((b) => [
    lit(b.id),
    lit(b.requestId),
    tripId(b.trip),
    sub(b.passenger),
    lit(b.pickup.label),
    lit(`SRID=4326;POINT(${String(b.pickup.lon)} ${String(b.pickup.lat)})`),
    String(b.pickup.offsetS),
    String(b.pickup.seq),
    lit(b.confirmedAt),
    lit(b.pickup.etaAt),
  ]),
)};
insert into public.ride_requests (id, kind, trip_id, passenger_id, driver_id, pickup_point, pickup_label, status, expires_at,
  created_at)
select v.req, 'request', t.id, v.passenger, t.driver_id, v.pin::extensions.geography, v.label, 'pending',
  t.departure_at - interval '1 minute', v.confirmed - interval '8 minutes'
from demo_seats as v join public.trips as t on t.id = v.trip;
insert into public.bookings (id, trip_id, passenger_id, driver_id, ride_request_id, status, pickup_label, pickup_offset_s,
  window_start_at, window_end_at, confirmed_at, edit_seq_seen, leg_duration_s, rules_snapshot)
select v.id, t.id, v.passenger, t.driver_id, v.req, 'confirmed', v.label, v.off, t.departure_at, t.window_end_at,
  v.confirmed, t.edit_seq, t.route_duration_s - v.off, private.rules_snapshot()
from demo_seats as v join public.trips as t on t.id = v.trip;
update public.ride_requests as r set status = 'accepted', booking_id = b.id, decided_at = b.confirmed_at + interval '2 minutes'
from public.bookings as b where b.ride_request_id = r.id;
`);
  // A past ride: confirmed, then completed the way the trip day leaves it (at the pickup, boarded, completed).
  out.push(`update public.bookings as b set status = 'completed', at_pickup_at = v.pickup::timestamptz,
  boarded_at = v.pickup::timestamptz + interval '1 minute', completed_at = v.done::timestamptz,
  arrival_source = 'driver_tap', pickup_code_at = v.pickup::timestamptz + interval '1 minute'
from (values
${rows(done.map((b) => [lit(b.id), lit(b.pickup.etaAt), lit(arrival(b.trip))]))}
) as v (id, pickup, done) where b.id = v.id::uuid;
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
select b.trip_id, v.seq, 'pickup', b.passenger_id, b.id, v.pin::extensions.geography, v.label, v.eta, v.eta,
  case when b.status = 'completed' then 'done' else 'pending' end::public.stop_status
from demo_seats as v join public.bookings as b on b.id = v.id;
update public.bookings as b set pickup_stop_id = s.id from public.trip_stops as s where s.booking_id = b.id;
update public.trips as t set seats_booked = v.n - v.done, route_version = t.route_version + v.n
from (values
${rows([...perTrip].map(([key, n]) => [tripId(key), String(n), String(done.filter((b) => b.trip === key).length)]))}
) as v (id, n, done) where t.id = v.id::uuid;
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
