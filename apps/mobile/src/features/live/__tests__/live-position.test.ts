// B38a client part 1 (04 §5.4): what the driver's task sends, and when. Pure functions, no native module.
import {
  buildPos,
  createThrottle,
  distanceM,
  roundAccuracy,
  roundHeading,
  type Fix,
  type LiveEta,
  type Throttle,
} from '../live-position';
import { parseLivePos } from '@cousj/schemas';

// `wallMs` is required now (L5). Where a test gives none, the fix is stamped with `nowMs` and the wall clock reads
// `nowMs` too: a device whose fixes arrive on time. Tests about stale or backwards stamps give their own.
const feed = (t: Throttle, f: Fix, nowMs: number, wallMs?: number) =>
  wallMs === undefined
    ? t.consider({ ...f, timestamp: nowMs }, nowMs, nowMs)
    : t.consider(f, nowMs, wallMs);

const HOME = { latitude: 33.9, longitude: 35.5 };
// 0.0001° of latitude is about 11.1 m
const north = (m: number): { latitude: number; longitude: number } => ({
  latitude: HOME.latitude + m / 111_195,
  longitude: HOME.longitude,
});
const fix = (at: { latitude: number; longitude: number }, extra: Partial<Fix> = {}): Fix => ({
  ...at,
  accuracy: 12,
  heading: 91,
  timestamp: 0,
  ...extra,
});

describe('the rounding of 04 §5.4', () => {
  it('keeps 4 decimals of latitude and longitude in the payload', () => {
    const pos = buildPos({
      seq: 1,
      ts: 1,
      fields: { status: 'moving', lat: 33.90123456, lng: 35.51987654, acc: 10, hdg: 90 },
      eta: { stops: [], src: 'model' },
    });
    expect(pos).toMatchObject({ lat: 33.9012, lng: 35.5199 });
  });
  it('rounds the accuracy up in 10 m steps, never understating it', () => {
    expect([0, 1, 10, 10.1, 49.9, 100].map(roundAccuracy)).toEqual([0, 10, 10, 20, 50, 100]);
  });
  it('rounds the heading to 15° steps in 0..345', () => {
    expect([0, 7, 8, 352, 353, 359.9, 360].map(roundHeading)).toEqual([0, 0, 15, 345, 0, 0, 0]);
  });
  it('measures a distance in metres', () => {
    expect(distanceM(HOME, north(100))).toBeGreaterThan(99);
    expect(distanceM(HOME, north(100))).toBeLessThan(101);
  });
});

describe('the payload (v 2)', () => {
  it('carries exactly the keys of 04 §5.4, with no speed, altitude or mock flag', () => {
    const pos = buildPos({
      seq: 7,
      ts: 1000,
      fields: { status: 'moving', lat: 1, lng: 2, acc: 10, hdg: 15 },
      eta: { stops: [{ seq: 1, s: 300 }], campus_s: 900, src: 'model' },
    });
    expect(Object.keys(pos).sort()).toEqual(
      ['acc', 'eta', 'hdg', 'lat', 'lng', 'seq', 'status', 'ts', 'v'].sort(),
    );
    expect(pos.v).toBe(2);
  });
  it('drops lat, lng, acc and hdg while starting, and still sends eta', () => {
    const pos = buildPos({
      seq: 1,
      ts: 1,
      fields: { status: 'starting' },
      eta: { stops: [], src: 'model' },
    });
    expect(pos).toEqual({
      v: 2,
      seq: 1,
      ts: 1,
      status: 'starting',
      eta: { stops: [], src: 'model' },
    });
  });
});

describe('the start zone and a noisy fix (review round 1)', () => {
  it('does not lift the mask for a fix whose own uncertainty still reaches into the zone', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    // 260 m away but "accurate to 100 m": the car may be at home
    expect(feed(throttle, fix(north(260), { accuracy: 100 }), 31_000)).toEqual({
      status: 'starting',
    });
    // the next, good fix is at home: still masked
    expect(feed(throttle, fix(HOME), 62_000)).toEqual({ status: 'starting' });
  });

  it('takes the start from a fix accurate to 50 m or better, and stays masked until one comes', () => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(north(500), { accuracy: 80 }), 0)).toEqual({ status: 'starting' });
    // the coarse fix was not the start: a good fix 1 km away starts the zone there
    expect(feed(throttle, fix(HOME), 31_000)).toEqual({ status: 'starting' });
    expect(feed(throttle, fix(north(100)), 62_000)).toEqual({ status: 'starting' });
    expect(feed(throttle, fix(north(500)), 93_000)).toMatchObject({ status: 'moving' });
  });

  it('accepts a fix at exactly 100 m of accuracy and drops one over', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    expect(feed(throttle, fix(north(500), { accuracy: 100 }), 6000)).toMatchObject({
      status: 'moving',
      acc: 100,
    });
    expect(feed(throttle, fix(north(900), { accuracy: 100.01 }), 40_000)).toBeNull();
  });

  it.each([Number.NaN, -5, Infinity])('drops a fix with the accuracy %s', (accuracy) => {
    expect(feed(createThrottle({}), fix(HOME, { accuracy }), 0)).toBeNull();
  });

  it('drops a fix with a coordinate or a time that is not a finite number', () => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix({ latitude: Number.NaN, longitude: 35.5 }), 0)).toBeNull();
    expect(feed(throttle, fix(HOME), Number.NaN)).toBeNull();
    expect(feed(throttle, fix(HOME), 0)).toEqual({ status: 'starting' });
  });

  it('does not go dark after a fix stamped in the future: a clock that went back is due again', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 86_400_000); // a stamp a day ahead
    expect(feed(throttle, fix(HOME), 20_000)).toEqual({ status: 'starting' });
  });
});

describe('a stale or impossible fix cannot become the start (security review)', () => {
  it('drops a cached fix older than 30 s when the caller gives the wall clock', () => {
    const throttle = createThrottle({});
    const day = 86_400_000;
    // a last-known fix from yesterday, 10 km away, is dropped and does not set the zone
    expect(feed(throttle, fix(north(10_000), { timestamp: 0 }), 0, day)).toBeNull();
    expect(feed(throttle, fix(HOME, { timestamp: day }), day, day)).toEqual({
      status: 'starting',
    });
    expect(
      feed(throttle, fix(HOME, { timestamp: day + 40_000 }), day + 40_000, day + 40_000),
    ).toEqual({
      status: 'starting',
    });
  });
  it('accepts a fix 30 s old and refuses one stamped more than 30 s ahead', () => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(HOME, { timestamp: 70_000 }), 70_000, 100_000)).toEqual({
      status: 'starting',
    });
    expect(feed(throttle, fix(HOME, { timestamp: 200_000 }), 200_000, 100_000)).toBeNull();
  });
  it.each([
    ['(0, 0), a known glitch', { latitude: 0, longitude: 0 }],
    ['a latitude over 90', { latitude: 91, longitude: 35.5 }],
    ['a longitude under -180', { latitude: 33.9, longitude: -181 }],
    ['a huge number', { latitude: 1e308, longitude: 35.5 }],
  ])('drops %s, and it does not set the zone', (_name, at) => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(at), 0)).toBeNull();
    feed(throttle, fix(HOME), 1000);
    expect(feed(throttle, fix(north(300)), 40_000)).toMatchObject({ status: 'moving' });
  });
  it('omits a heading that is not a finite number', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    const sent = feed(throttle, fix(north(400), { heading: Infinity }), 40_000);
    expect(sent).toMatchObject({ status: 'moving' });
    expect(sent).not.toHaveProperty('hdg');
  });
});

describe('the throttle (04 §5.4)', () => {
  const settled = () => {
    // a throttle whose car has already left the start zone: first fix 400 m north of nothing is not needed,
    // so move the origin first
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    feed(throttle, fix(north(300)), 31_000); // leaves the 250 m zone
    return throttle;
  };

  it('sends the first usable fix at once, as starting and without coordinates', () => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(HOME), 0)).toEqual({ status: 'starting' });
  });

  it('drops a fix less accurate than 100 m, and it does not set the start zone', () => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(HOME, { accuracy: 100.5 }), 0)).toBeNull();
    expect(feed(throttle, fix(HOME, { accuracy: null }), 1000)).toBeNull();
    // the first usable fix, far from the dropped one, is the start
    expect(feed(throttle, fix(north(1000)), 2000)).toEqual({ status: 'starting' });
  });

  it('masks the start zone: no coordinates within 250 m of where sharing began', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    expect(feed(throttle, fix(north(240)), 31_000)).toEqual({ status: 'starting' });
  });

  it('lifts the mask once the car leaves the zone, and does not bring it back', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    expect(feed(throttle, fix(north(275)), 6000)).toMatchObject({
      status: 'moving',
      lat: expect.any(Number) as number,
    });
    // back at the front door: still moving, the home is no longer a secret to guard
    expect(feed(throttle, fix(HOME), 60_000)).toMatchObject({ status: 'moving' });
  });

  it('honours a different mask radius from the session settings', () => {
    const throttle = createThrottle({ startMaskM: 50 });
    feed(throttle, fix(HOME), 0);
    expect(feed(throttle, fix(north(70)), 6000)).toMatchObject({ status: 'moving' });
  });

  it('sends nothing less than 5 s after the last send, however far the car moved', () => {
    const throttle = settled();
    expect(feed(throttle, fix(north(500)), 31_000 + 4999)).toBeNull();
  });

  it('after 5 s sends when the car moved 20 m, and not when it moved less', () => {
    const throttle = settled();
    expect(feed(throttle, fix(north(319)), 36_000)).toBeNull();
    expect(feed(throttle, fix(north(321)), 37_000)).toMatchObject({ status: 'moving' });
  });

  it('sends a heartbeat after 30 s even when the car stands still', () => {
    const throttle = settled();
    expect(feed(throttle, fix(north(300)), 31_000 + 29_999)).toBeNull();
    expect(feed(throttle, fix(north(300)), 31_000 + 30_000)).toMatchObject({ status: 'moving' });
  });

  it('measures the move from the last position sent, not from the last fix seen', () => {
    const throttle = settled();
    expect(feed(throttle, fix(north(310)), 37_000)).toBeNull(); // 10 m: no
    expect(feed(throttle, fix(north(321)), 38_000)).toMatchObject({ status: 'moving' }); // 21 m from the sent one
  });

  it('omits the heading when the fix has none or a negative one', () => {
    const a = settled();
    const sent = feed(a, fix(north(400), { heading: null }), 40_000);
    expect(sent).not.toBeNull();
    expect(sent).not.toHaveProperty('hdg');
    const b = settled();
    expect(feed(b, fix(north(400), { heading: -1 }), 40_000)).not.toHaveProperty('hdg');
  });
});

describe('the 5 s spacing holds against fix times that go backwards (L5, review 17 Dec)', () => {
  const W = 1_000_000;
  /** A throttle whose car has left the start zone, with its last send at `W` and every later fix near the wall. */
  const moving = (): Throttle => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME, { timestamp: W - 40_000 }), W - 40_000, W - 40_000);
    feed(throttle, fix(north(300), { timestamp: W }), W, W);
    return throttle;
  };

  it('sends at most once for fixes stamped backwards 55 m apart inside the wall window', () => {
    const throttle = moving();
    let sent = 0;
    for (let i = 1; i <= 20; i++) {
      const at = W + 29_000 - i * 1000; // 28 s ahead of the wall, then back by a second each time
      if (feed(throttle, fix(north(300 + i * 55), { timestamp: at }), at, W) !== null) sent += 1;
    }
    expect(sent).toBe(1);
  });

  it('sends nothing for a fix stamped before the last send, however far the car moved', () => {
    const throttle = moving();
    expect(feed(throttle, fix(north(900), { timestamp: W - 1000 }), W - 1000, W)).toBeNull();
    expect(feed(throttle, fix(north(900), { timestamp: W - 29_000 }), W - 29_000, W)).toBeNull();
  });

  it('does not let two alternating stamps send on every call', () => {
    const throttle = moving();
    let sent = 0;
    for (let i = 1; i <= 10; i++) {
      const at = i % 2 === 0 ? W - 29_000 : W + 29_000;
      if (feed(throttle, fix(north(300 + i * 55), { timestamp: at }), at, W) !== null) sent += 1;
    }
    expect(sent).toBe(1);
  });

  it('keeps the spacing from the latest send, not from an older one', () => {
    const throttle = moving();
    expect(
      feed(throttle, fix(north(500), { timestamp: W + 10_000 }), W + 10_000, W + 10_000),
    ).not.toBeNull();
    // 3 s after the latest send, and 13 s after the earlier one
    expect(
      feed(throttle, fix(north(700), { timestamp: W + 13_000 }), W + 13_000, W + 13_000),
    ).toBeNull();
  });

  it('is due again once the device clock itself was set back, so sharing never goes dark', () => {
    const throttle = moving();
    const later = W - 600_000; // the wall clock jumped back 10 minutes
    expect(feed(throttle, fix(north(900), { timestamp: later }), later, later)).toMatchObject({
      status: 'moving',
    });
  });

  it('is due again after a set-back of the device clock of any size, even 1 s (review round 2)', () => {
    const throttle = moving();
    // a send stamped 29 s ahead of the wall, then the clock reads 1 s earlier: a 30 s rule would stay silent
    expect(
      feed(throttle, fix(north(500), { timestamp: W + 29_000 }), W + 29_000, W),
    ).not.toBeNull();
    expect(
      feed(throttle, fix(north(900), { timestamp: W - 1000 }), W - 1000, W - 1000),
    ).toMatchObject({
      status: 'moving',
    });
  });

  it('still counts the last send from the wall window it was made in', () => {
    const throttle = moving();
    // a stamp 30 s ahead of the wall is allowed in, and 4 s later on the wall the spacing still holds
    expect(
      feed(throttle, fix(north(500), { timestamp: W + 30_000 }), W + 30_000, W),
    ).not.toBeNull();
    expect(feed(throttle, fix(north(900), { timestamp: W + 4000 }), W + 4000, W + 4000)).toBeNull();
  });

  it.each([Number.NaN, Infinity, -Infinity])('drops every fix when wallMs is %s', (wall) => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(HOME, { timestamp: 5 }), 5, wall)).toBeNull();
  });

  it.each([Number.NaN, Infinity])('drops a fix whose own timestamp is %s', (timestamp) => {
    const throttle = createThrottle({});
    expect(feed(throttle, fix(HOME, { timestamp }), 5, 5)).toBeNull();
  });

  it('cannot be called without the wall clock (a type error, so no caller can leave the check off)', () => {
    const throttle = createThrottle({});
    // @ts-expect-error wallMs is required
    expect(() => throttle.consider(fix(HOME), 0)).not.toThrow();
  });
});

describe('the eta list is cut to the 4 stops of 04 §5.4', () => {
  it('keeps the first four stops, in route order', () => {
    const stops = [1, 2, 3, 4, 5, 6].map((seq) => ({ seq, s: seq * 60 }));
    const pos = buildPos({
      seq: 1,
      ts: 1,
      fields: { status: 'starting' },
      eta: { stops, src: 'pace' },
    });
    expect(pos.eta.stops.map((stop) => stop.seq)).toEqual([1, 2, 3, 4]);
  });
});

describe('buildPos always yields a message the schema accepts (review round 1, L-2, L-3)', () => {
  const build = (eta: LiveEta, ts = 1_800_000_000_000) =>
    buildPos({ seq: 1, ts, fields: { status: 'starting' }, eta });

  it.each([
    ['a negative stop eta', { stops: [{ seq: 1, s: -5 }], src: 'model' as const }],
    ['a NaN stop eta', { stops: [{ seq: 1, s: Number.NaN }], src: 'model' as const }],
    [
      'an eta of a million seconds',
      { stops: [{ seq: 1, s: 1e6 }], campus_s: 1e6, src: 'pace' as const },
    ],
    ['a fractional eta', { stops: [{ seq: 1, s: 12.7 }], campus_s: 99.5, src: 'pace' as const }],
    ['a NaN campus eta', { stops: [], campus_s: Number.NaN, src: 'traffic' as const }],
    [
      'repeated and unordered stops',
      {
        stops: [
          { seq: 2, s: 5 },
          { seq: 2, s: 6 },
          { seq: 1, s: 7 },
          { seq: 3, s: 8 },
        ],
        src: 'model' as const,
      },
    ],
  ])('for %s', (_name, eta) => {
    expect(parseLivePos(build(eta))).not.toBeNull();
  });

  it('clamps and rounds to whole seconds, and leaves out a stop with no number', () => {
    const pos = build({
      stops: [
        { seq: 1, s: -5 },
        { seq: 2, s: Number.NaN },
        { seq: 3, s: 12.6 },
        { seq: 4, s: 1e6 },
      ],
      campus_s: 99.4,
      src: 'model',
    });
    expect(pos.eta).toEqual({
      stops: [
        { seq: 1, s: 0 },
        { seq: 3, s: 13 },
        { seq: 4, s: 86_399 },
      ],
      campus_s: 99,
      src: 'model',
    });
  });

  it('rounds a fractional fix time to whole milliseconds', () => {
    expect(parseLivePos(build({ stops: [], src: 'model' }, 1_800_000_000_000.4))).toMatchObject({
      ts: 1_800_000_000_000,
    });
  });

  it('omits a heading over 360 instead of building a message the schema refuses', () => {
    const throttle = createThrottle({});
    feed(throttle, fix(HOME), 0);
    const sent = feed(throttle, fix(north(400), { heading: 1e20 }), 40_000);
    expect(sent).toMatchObject({ status: 'moving' });
    expect(sent).not.toHaveProperty('hdg');
  });
});
