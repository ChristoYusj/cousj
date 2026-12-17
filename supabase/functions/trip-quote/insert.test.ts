// insert.ts (B15 part 5b; 03 §3.7, §4.3; 04 §3.3.2): the reader of `svc.insert_quote_context`'s answer. It takes the
// ends first and last, the passenger stops of the trip's one kind between them, at most five stops, every point, time
// and count in range, and refuses anything else as a fault. The insert computation's tests join this file with it.
import assert from 'node:assert/strict';
import type { LngLat } from '../_shared/geo.ts';
import { readInsertContext, type InsertContext } from './insert.ts';

const TRIP = '7a000000-0000-4000-8000-000000000001';
const REQ = '9e000000-0000-4000-8000-000000000001';
const S_O = '50000000-0000-4000-8000-000000000000';
const S_B1 = '50000000-0000-4000-8000-000000000001';
const S_B2 = '50000000-0000-4000-8000-000000000002';
const S_C = '50000000-0000-4000-8000-000000000009';

const PT: Record<string, LngLat> = {
  O: [35.6, 33.95],
  B1: [35.59, 33.92],
  B2: [35.58, 33.9],
  C: [35.5635, 33.8654],
  P: [35.595, 33.935],
};

const SETTINGS = {
  tod_factors: { windows: [], otherwise: 1 },
  slice_s: 900,
  dwell_s: 60,
  max_snap_m: 500,
  min_distance_m: 1000,
  simplify_tolerance_m: 0,
  dataset_version: '2026-12-01',
};

/** Tue 6 Oct 2026, 07:00 Beirut (04:00Z): O, B1 (promised 04:10), B2 (promised 04:40, the driver waits), CST. */
function twoRiders(over: Partial<InsertContext> = {}): InsertContext {
  return {
    campus: { point: PT.C!, label: 'CST Mar Roukoz' },
    settings: SETTINGS,
    holidays: [],
    trip_id: TRIP,
    route_version: 3,
    direction: 'to_campus',
    departure_at: '2026-10-06T04:00:00+00:00',
    latest_arrival_at: '2026-10-06T05:00:00+00:00',
    route_distance_m: 18_000,
    route_duration_s: 1_800,
    stops: [
      stop(S_O, 0, 'origin', 'O', '2026-10-06T04:00:00+00:00', null, null),
      stop(S_B1, 1, 'pickup', 'B1', '2026-10-06T04:10:00+00:00', '2026-10-06T04:10:00+00:00', 600),
      stop(S_B2, 2, 'pickup', 'B2', '2026-10-06T04:40:00+00:00', '2026-10-06T04:40:00+00:00', 600),
      stop(S_C, 3, 'destination', 'C', '2026-10-06T04:51:00+00:00', null, 600),
    ],
    request: { id: REQ, point: PT.P!, label: 'Fixture Pickup' },
    ...over,
  };
}

function stop(
  id: string,
  seq: number,
  kind: string,
  at: string,
  eta: string | null,
  promised: string | null,
  leg: number | null,
) {
  return {
    id,
    seq,
    kind,
    point: PT[at]!,
    label: `Fixture ${at}`,
    planned_eta_at: eta,
    promised_at: promised,
    leg_distance_m: leg === null ? null : leg * 10,
    leg_duration_s: leg,
  };
}

Deno.test('readInsertContext refuses a shape the computation cannot trust', () => {
  const good = JSON.parse(JSON.stringify(twoRiders())) as Record<string, unknown>;
  assert.equal(readInsertContext(good).trip_id, TRIP);
  const broken: [string, (c: Record<string, unknown>) => void][] = [
    ['no stops', (c) => (c.stops = [])],
    ['origin not first', (c) => ((c.stops as { kind: string }[])[0]!.kind = 'pickup')],
    ['destination not last', (c) => ((c.stops as { kind: string }[])[3]!.kind = 'pickup')],
    ['a drop-off to a campus', (c) => ((c.stops as { kind: string }[])[1]!.kind = 'dropoff')],
    ['a bad point', (c) => ((c.request as { point: unknown }).point = [200, 1])],
    ['a bad direction', (c) => (c.direction = 'sideways')],
    ['a bad trip id', (c) => (c.trip_id = 'x')],
    ['a bad time', (c) => (c.departure_at = 'soon')],
    [
      'six stops already',
      (c) => {
        // Every kind in its place, ids unique, seqs growing, so only the count refuses it.
        type S = { id: string; seq: number };
        const [o, b1, b2, d] = c.stops as S[];
        const more = (s: S, n: number): S => ({ ...s, id: s.id.replace(/.$/, String(n)), seq: n });
        c.stops = [o, b1, b2, more(b1!, 3), more(b2!, 4), { ...d!, seq: 5 }];
      },
    ],
    ['one stop only', (c) => (c.stops = (c.stops as unknown[]).slice(0, 1))],
    ['a bad request id', (c) => ((c.request as { id: unknown }).id = 'x')],
    ['an empty request label', (c) => ((c.request as { label: unknown }).label = '')],
    ['no request', (c) => (c.request = null)],
    ['no campus point', (c) => (c.campus = { label: 'CST Mar Roukoz' })],
    ['no settings', (c) => (c.settings = null)],
    ['a holiday that is not a date string', (c) => (c.holidays = [20261008])],
    ['a fractional route count', (c) => (c.route_distance_m = 1.5)],
    ['a negative route version', (c) => (c.route_version = -1)],
    ['a time without its offset', (c) => (c.departure_at = '2026-10-06T04:00:00')],
    ['a negative leg', (c) => ((c.stops as { leg_duration_s: unknown }[])[1]!.leg_duration_s = -1)],
    [
      'a promise on the origin',
      (c) => ((c.stops as { promised_at: unknown }[])[0]!.promised_at = '2026-10-06T04:00:00Z'),
    ],
    ['a bad stop id', (c) => ((c.stops as { id: unknown }[])[2]!.id = 'x')],
    // Critique round 1 (B15 part 5b, G1): the stop ids, the seq order and the settings the computation reads.
    ['two stops with one id', (c) => ((c.stops as { id: unknown }[])[2]!.id = S_B1)],
    ['a seq that is not a count', (c) => ((c.stops as { seq: unknown }[])[1]!.seq = 'x')],
    ['seqs out of order', (c) => ((c.stops as { seq: unknown }[])[2]!.seq = 1)],
    ['no campus label', (c) => (c.campus = { point: PT.C })],
    ['a setting missing', (c) => (c.settings = { ...(c.settings as object), slice_s: undefined })],
    ['a negative setting', (c) => (c.settings = { ...(c.settings as object), dwell_s: -1 })],
    ['no dataset version', (c) => (c.settings = { ...(c.settings as object), dataset_version: 7 })],
    [
      'no time-of-day factors',
      (c) => (c.settings = { ...(c.settings as object), tod_factors: null }),
    ],
  ];
  for (const [name, edit] of broken) {
    const c = JSON.parse(JSON.stringify(twoRiders())) as Record<string, unknown>;
    edit(c);
    assert.throws(() => readInsertContext(c), Error, name);
  }
});

Deno.test('readInsertContext refuses an empty stop label (the store would)', () => {
  const c = JSON.parse(JSON.stringify(twoRiders())) as { stops: { label: string }[] };
  c.stops[1]!.label = '';
  assert.throws(() => readInsertContext(c), Error);
});

Deno.test(
  'readInsertContext takes a trip from a campus with its drop-offs, and refuses a non-object',
  () => {
    const c = JSON.parse(JSON.stringify(twoRiders())) as {
      direction: string;
      latest_arrival_at: string | null;
      stops: { kind: string; promised_at: string | null }[];
    };
    c.direction = 'from_campus';
    c.latest_arrival_at = null;
    for (const s of c.stops.slice(1, -1)) {
      s.kind = 'dropoff';
      s.promised_at = null;
    }
    assert.equal(readInsertContext(c).direction, 'from_campus');
    c.stops[1]!.promised_at = '2026-10-06T04:10:00Z';
    assert.throws(() => readInsertContext(c), Error, 'a promise on a drop-off');
    for (const raw of [null, 'context', 42, undefined]) {
      assert.throws(() => readInsertContext(raw), Error);
    }
  },
);
