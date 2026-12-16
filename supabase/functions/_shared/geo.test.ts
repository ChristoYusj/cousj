// geo.ts (B15 part 3d): the helpers trip-quote's numbers rest on.
import assert from 'node:assert/strict';
import { encodePolyline, fallbackLeg, haversineM, round5, simplify, type LngLat } from './geo.ts';

Deno.test(
  'haversineM: one degree of latitude is about 111.2 km, and a point to itself is 0',
  () => {
    assert.equal(Math.round(haversineM([35.5, 33.0], [35.5, 34.0])), 111_195);
    assert.equal(haversineM([35.59512, 33.92353], [35.59512, 33.92353]), 0);
  },
);

Deno.test('round5 rounds to 5 decimals as publish_trip does', () => {
  assert.equal(round5(33.923534), 33.92353);
  assert.equal(round5(35.595125), 35.59513);
  assert.equal(round5(-0.000004), 0);
  assert.equal(round5(34.700004), 34.7);
});

// Review round 1 (B15 part 3d): Postgres's round(v::numeric, 5) takes the double at 15 significant digits, then
// rounds half away from zero; Math.round(v * 1e5) misses ties, since v * 1e5 is not exact.
// Expected values read from the local Postgres 17 (select round(v::float8::numeric, 5)).
Deno.test('round5 matches Postgres on ties and at 15 significant digits', () => {
  assert.equal(round5(33.767635), 33.76764);
  assert.equal(round5(-33.767635), -33.76764);
  assert.equal(round5(33.7676349999999), 33.76763);
  assert.equal(round5(33.76763499999999), 33.76764);
  assert.equal(round5(0.000005), 0.00001);
  assert.equal(round5(5e-7), 0);
  assert.equal(round5(180), 180);
  assert.ok(Object.is(round5(-0.000004), 0));
});

Deno.test('fallbackLeg is the straight line x 1.4 at 30 km/h (04 §3.7)', () => {
  const a: LngLat = [35.5, 33.0];
  const b: LngLat = [35.5, 33.1];
  const straight = haversineM(a, b);
  const leg = fallbackLeg(a, b);
  assert.equal(leg.distanceM, Math.round(straight * 1.4));
  assert.equal(leg.durationS, Math.ceil(leg.distanceM / (30_000 / 3_600)));
  assert.equal(fallbackLeg(a, a).durationS, 0);
});

Deno.test(
  'simplify keeps both ends, drops points under the tolerance and keeps a real corner',
  () => {
    const straight: LngLat[] = [
      [35.5, 33.0],
      [35.5, 33.00001],
      [35.5, 33.00002],
      [35.5, 33.01],
    ];
    assert.deepEqual(simplify(straight, 10), [
      [35.5, 33.0],
      [35.5, 33.01],
    ]);
    const corner: LngLat[] = [
      [35.5, 33.0],
      [35.51, 33.0],
      [35.51, 33.01],
    ];
    assert.deepEqual(simplify(corner, 10), corner);
    assert.deepEqual(simplify(corner, 0), corner, 'a tolerance of 0 keeps every point');
    assert.deepEqual(simplify(corner.slice(0, 2), 10), corner.slice(0, 2));
  },
);

Deno.test('encodePolyline writes precision 5, lat then lng (the reference example)', () => {
  assert.equal(
    encodePolyline([
      [-120.2, 38.5],
      [-120.95, 40.7],
      [-126.453, 43.252],
    ]),
    '_p~iF~ps|U_ulLnnqC_mqNvxq`@',
  );
  assert.equal(encodePolyline([]), '');
});
