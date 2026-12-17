// pin.ts (B15 pin mode; 03 §4.3 `pin`, 04 §3.3.1, §3.3.6, 05 M17): the body's shape, the snap check, the drive
// time between the pin and the chosen campus in the trip's direction, the fallback when OSRM does not answer, and
// the drive times of the nearby places inside the budget. A fake router records every call.
import assert from 'node:assert/strict';
import { fallbackLeg, type LngLat } from '../_shared/geo.ts';
import { OsrmError } from '../_shared/osrm.ts';
import { QuoteError } from './quote.ts';
import { parsePin, pinCheck, type PinContext, type PinRouter } from './pin.ts';

const CAMPUS_ID = 'C0000000-0000-4000-8000-000000000001';
const PIN: LngLat = [35.59512, 33.92353];
const CAMPUS: LngLat = [35.5635, 33.8654];
const PLACE_A: LngLat = [35.6, 33.925];
const PLACE_B: LngLat = [35.59, 33.92];

const CTX: PinContext = {
  campus: { point: CAMPUS, label: 'CST Mar Roukoz' },
  place_label: 'Fixture Near',
  settings: { max_snap_m: 500 },
  places: [
    {
      place_id: 'p0000000-0000-4000-8000-00000000000a',
      name: 'Corner A',
      point: PLACE_A,
      distance_m: 450,
    },
    {
      place_id: 'p0000000-0000-4000-8000-00000000000b',
      name: 'Corner B',
      point: PLACE_B,
      distance_m: 600,
    },
  ],
};

const NAME = new Map([
  [PIN.join(','), 'P'],
  [CAMPUS.join(','), 'C'],
  [PLACE_A.join(','), 'A'],
  [PLACE_B.join(','), 'B'],
]);
const name = (p: LngLat): string => NAME.get(p.join(',')) ?? '?';

function fakeRouter(
  opts: {
    snap?: number | OsrmError;
    drive?: Partial<Record<string, OsrmError | 'hang' | 'late'>>;
  } = {},
): PinRouter & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    snap(point) {
      calls.push(`snap ${name(point)}`);
      const s = opts.snap ?? 61.6;
      return s instanceof OsrmError
        ? Promise.reject(s)
        : Promise.resolve({ distanceM: s, point: [35.5950051, 33.9231049] });
    },
    drive(points) {
      const key = points.map(name).join(';');
      calls.push(`drive ${key}`);
      const fault = opts.drive?.[key];
      if (fault === 'hang') return new Promise(() => {});
      if (fault === 'late') {
        return new Promise((resolve) =>
          setTimeout(() => resolve({ distanceM: 1, durationS: 1 }), 100),
        );
      }
      if (fault) return Promise.reject(fault);
      const far = key.includes('A') ? 1 : key.includes('B') ? 2 : 0;
      return Promise.resolve({ distanceM: 9_000 + far * 100, durationS: 700 + far * 10 });
    },
  };
}

const rejectsWith =
  (code: string, field = 'pin') =>
  (e: unknown) =>
    e instanceof QuoteError && e.code === code && e.status === 400 && e.detail.field === field;

// --- the body ---------------------------------------------------------------------------------------------------

const good = {
  mode: 'pin',
  campus_id: CAMPUS_ID,
  direction: 'to_campus',
  purpose: 'pickup',
  point: { lat: 33.923534, lng: 35.595124 },
};

Deno.test('parsePin: the five keys, the campus id lower-cased', () => {
  assert.deepEqual(parsePin(good), {
    mode: 'pin',
    campusId: CAMPUS_ID.toLowerCase(),
    direction: 'to_campus',
    purpose: 'pickup',
    lat: 33.923534,
    lng: 35.595124,
  });
  for (const [purpose, direction] of [
    ['departure', 'to_campus'],
    ['pickup', 'to_campus'],
    ['destination', 'from_campus'],
    ['dropoff', 'from_campus'],
  ]) {
    assert.equal(parsePin({ ...good, purpose, direction }).purpose, purpose);
  }
});

Deno.test('parsePin: each wrong body names its field and rule', () => {
  const cases: [Record<string, unknown>, string, string][] = [
    [{ ...good, departure_at: '2026-10-06T07:20:00+03:00' }, 'departure_at', 'unknown_key'],
    [{ ...good, extra: 1 }, 'extra', 'unknown_key'],
    [{ ...good, campus_id: 'CST' }, 'campus_id', 'uuid'],
    [{ ...good, direction: 'both' }, 'direction', 'one_of'],
    [{ ...good, purpose: 'home' }, 'purpose', 'one_of'],
    [{ ...good, purpose: undefined }, 'purpose', 'one_of'],
    // A pickup is on the way to the campus, a drop-off on the way from it (05 M17's route).
    [{ ...good, purpose: 'dropoff' }, 'purpose', 'direction'],
    [{ ...good, purpose: 'departure', direction: 'from_campus' }, 'purpose', 'direction'],
    [{ ...good, point: { lat: 91, lng: 35 } }, 'pin', 'lat_lng'],
    [{ ...good, point: { lat: 33.9, lng: 35.5, label: 'x' } }, 'pin', 'lat_lng'],
    [{ ...good, point: { lat: '33.9', lng: 35.5 } }, 'pin', 'lat_lng'],
    [{ ...good, point: null }, 'pin', 'lat_lng'],
  ];
  for (const [body, field, rule] of cases) {
    assert.throws(
      () => parsePin(body),
      (e: unknown) =>
        e instanceof QuoteError &&
        e.code === 'invalid_input' &&
        e.detail.field === field &&
        e.detail.rule === rule,
      `${field} ${rule}`,
    );
  }
});

// --- the check --------------------------------------------------------------------------------------------------

Deno.test('to a campus: snap the pin, drive pin to campus, each place to the campus', async () => {
  const router = fakeRouter();
  const view = await pinCheck({ direction: 'to_campus', point: PIN }, CTX, router);
  assert.deepEqual(view, {
    snapped: { lat: 33.9231, lng: 35.59501 },
    snap_m: 62,
    place_label: 'Fixture Near',
    drive_to_campus_s: 700,
    drive_to_campus_m: 9_000,
    estimated: false,
    places: [
      {
        place_id: CTX.places[0]!.place_id,
        name: 'Corner A',
        point: { lat: 33.925, lng: 35.6 },
        distance_m: 450,
        drive_to_campus_s: 710,
      },
      {
        place_id: CTX.places[1]!.place_id,
        name: 'Corner B',
        point: { lat: 33.92, lng: 35.59 },
        distance_m: 600,
        drive_to_campus_s: 720,
      },
    ],
  });
  assert.deepEqual(router.calls.sort(), ['drive A;C', 'drive B;C', 'drive P;C', 'snap P']);
});

Deno.test('from a campus: every drive starts at the campus', async () => {
  const router = fakeRouter();
  const view = await pinCheck({ direction: 'from_campus', point: PIN }, CTX, router);
  assert.equal(view.drive_to_campus_s, 700);
  assert.deepEqual(router.calls.sort(), ['drive C;A', 'drive C;B', 'drive C;P', 'snap P']);
});

Deno.test('no places: one snap and one drive', async () => {
  const router = fakeRouter();
  const view = await pinCheck(
    { direction: 'to_campus', point: PIN },
    { ...CTX, places: [] },
    router,
  );
  assert.deepEqual(view.places, []);
  assert.deepEqual(router.calls, ['snap P', 'drive P;C']);
});

Deno.test('a snap beyond route.max_snap_m, or no road at all, is pin_off_road', async () => {
  await assert.rejects(
    pinCheck({ direction: 'to_campus', point: PIN }, CTX, fakeRouter({ snap: 501 })),
    rejectsWith('pin_off_road'),
  );
  // A limit that is not a number refuses rather than skipping the check.
  await assert.rejects(
    pinCheck(
      { direction: 'to_campus', point: PIN },
      { ...CTX, settings: { max_snap_m: Number.NaN } },
      fakeRouter(),
    ),
    rejectsWith('pin_off_road'),
  );
  // Exactly the limit passes.
  const atLimit = await pinCheck(
    { direction: 'to_campus', point: PIN },
    CTX,
    fakeRouter({ snap: 500 }),
  );
  assert.equal(atLimit.snap_m, 500);
  await assert.rejects(
    pinCheck(
      { direction: 'to_campus', point: PIN },
      CTX,
      fakeRouter({ snap: new OsrmError('no_route') }),
    ),
    rejectsWith('pin_off_road'),
  );
  await assert.rejects(
    pinCheck(
      { direction: 'to_campus', point: PIN },
      CTX,
      fakeRouter({ drive: { 'P;C': new OsrmError('no_route') } }),
    ),
    rejectsWith('pin_off_road'),
  );
});

Deno.test(
  'OSRM down at the snap: the straight-line estimate, no snapped point, no place times',
  async () => {
    const router = fakeRouter({ snap: new OsrmError('unavailable') });
    const view = await pinCheck({ direction: 'to_campus', point: PIN }, CTX, router);
    const leg = fallbackLeg(PIN, CAMPUS);
    assert.equal(view.estimated, true);
    assert.equal(view.snapped, null);
    assert.equal(view.snap_m, null);
    assert.equal(view.drive_to_campus_s, leg.durationS);
    assert.equal(view.drive_to_campus_m, leg.distanceM);
    assert.deepEqual(
      view.places.map((p) => p.drive_to_campus_s),
      [null, null],
    );
    // OSRM is not asked again once it failed.
    assert.deepEqual(router.calls, ['snap P']);
  },
);

Deno.test('OSRM down at the drive: the estimate, the snapped point kept', async () => {
  const router = fakeRouter({ drive: { 'P;C': new OsrmError('unavailable') } });
  const view = await pinCheck({ direction: 'to_campus', point: PIN }, CTX, router);
  assert.equal(view.estimated, true);
  assert.equal(view.snap_m, 62);
  assert.equal(view.drive_to_campus_s, fallbackLeg(PIN, CAMPUS).durationS);
});

Deno.test(
  'a place whose drive fails or outlasts the budget has no time; the rest stands',
  async () => {
    const router = fakeRouter({ drive: { 'A;C': 'hang', 'B;C': new OsrmError('no_route') } });
    const started = Date.now();
    const view = await pinCheck({ direction: 'to_campus', point: PIN }, CTX, router, 40);
    assert.ok(Date.now() - started < 1_000);
    assert.equal(view.estimated, false);
    assert.equal(view.drive_to_campus_s, 700);
    assert.deepEqual(
      view.places.map((p) => [p.name, p.drive_to_campus_s]),
      [
        ['Corner A', null],
        ['Corner B', null],
      ],
    );
  },
);

Deno.test('a place that answers after the budget has no time', async () => {
  const router = fakeRouter({ drive: { 'A;C': 'late' } });
  const view = await pinCheck({ direction: 'to_campus', point: PIN }, CTX, router, 40);
  assert.deepEqual(
    view.places.map((p) => [p.name, p.drive_to_campus_s]),
    [
      ['Corner A', null],
      ['Corner B', 720],
    ],
  );
  // Let the late answer's timer end inside the test.
  await new Promise((resolve) => setTimeout(resolve, 120));
});

Deno.test('a fault that is not OSRM is not swallowed', async () => {
  const router = fakeRouter();
  router.snap = () => Promise.reject(new TypeError('fixture fault'));
  await assert.rejects(
    pinCheck({ direction: 'to_campus', point: PIN }, CTX, router),
    (e: unknown) => e instanceof TypeError,
  );
});
