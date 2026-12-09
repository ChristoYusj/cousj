// The ETA model in TypeScript (04 §3.4; B15 part 3a): the golden cases of 04 §3.8, from the same fixture the SQL
// model's generated pgTAP reads (packages/test-fixtures/golden/eta.json), so the two stay in step.
import assert from 'node:assert/strict';
import golden from '../../../packages/test-fixtures/golden/eta.json' with { type: 'json' };
import { beirutDay, planStopTimes, todFactor } from './eta-model.ts';
import type { EtaSettings, StopKind, TodFactors } from './eta-model.ts';

const FACTORS = golden.settings['eta.tod_factors'] as TodFactors;
const settings = (holidays: string[], factors: TodFactors = FACTORS): EtaSettings => ({
  factors,
  sliceS: golden.settings['eta.long_leg_slice_s'],
  dwellS: golden.settings['trip.pickup_dwell_s'],
  isHoliday: (day) => holidays.includes(day),
});
const instant = (iso: string): number => new Date(iso).getTime();

for (const c of golden.cases) {
  Deno.test(`golden ${c.id}: ${c.note}`, () => {
    const got = planStopTimes(
      c.legs,
      new Date(c.departure_at),
      c.kinds as StopKind[],
      c.promised.map((p) => (p === null ? null : new Date(p))),
      settings(c.holidays, (c as { tod_factors?: TodFactors }).tod_factors ?? FACTORS),
    );
    assert.deepEqual(
      got.map((d) => d.getTime()),
      c.expected.map(instant),
    );
  });
}

Deno.test('the golden file holds ETA-1 to ETA-8 (04 §3.8)', () => {
  const ids = golden.cases.map((c) => c.id);
  for (let n = 1; n <= 8; n++) assert.ok(ids.includes(`ETA-${String(n)}`), `ETA-${String(n)}`);
});

Deno.test('the day and time are read in Asia/Beirut, whatever the instant offset says', () => {
  // 05:25 UTC on Mon 26 Oct 2026 is 07:25 in Beirut (UTC+2 since the DST change): a Monday, factor 1.80
  assert.deepEqual(beirutDay(new Date('2026-10-26T05:25:00Z')), {
    date: '2026-10-26',
    isoDay: 1,
    time: '07:25',
  });
  assert.equal(todFactor(new Date('2026-10-26T05:25:00Z'), settings([])), 1.8);
  // 21:30 UTC on Sat 10 Oct is 00:30 on Sunday in Beirut
  assert.deepEqual(beirutDay(new Date('2026-10-10T21:30:00Z')), {
    date: '2026-10-11',
    isoDay: 7,
    time: '00:30',
  });
});

Deno.test('a holiday is a Sunday, and only for the date it names', () => {
  const at = new Date('2026-10-08T07:20:00+03:00');
  assert.equal(todFactor(at, settings([])), 1.8);
  assert.equal(todFactor(at, settings(['2026-10-08'])), 1.05);
  assert.equal(todFactor(at, settings(['2026-10-09'])), 1.8);
});

Deno.test('a window holds from its start up to, not including, its end', () => {
  assert.equal(todFactor(new Date('2026-10-06T06:30:00+03:00'), settings([])), 1.4);
  assert.equal(todFactor(new Date('2026-10-06T06:29:59+03:00'), settings([])), 1.1);
  assert.equal(todFactor(new Date('2026-10-06T23:00:00+03:00'), settings([])), 1.05);
  assert.equal(todFactor(new Date('2026-10-06T04:59:59+03:00'), settings([])), 1.05);
});

Deno.test('the seconds are whole and rounded up, with no floating-point drift', () => {
  // in binary floating point 100 × 1.1 is 110.00000000000001, which a plain ceil would make 111 s
  const out = planStopTimes(
    [100, 7],
    new Date('2026-10-06T22:00:00+03:00'),
    ['pickup', 'destination'],
    [null, null],
    settings([]),
  );
  // 22:00 + 110 s = 22:01:50; + 60 s dwell = 22:02:50; 7 × 1.10 = 7.7, rounded up to 8 s
  assert.deepEqual(
    out.map((d) => d.toISOString()),
    ['2026-10-06T19:01:50.000Z', '2026-10-06T19:02:58.000Z'],
  );
});

Deno.test('refuses inputs that do not describe a trip', () => {
  const at = new Date('2026-10-06T07:20:00+03:00');
  const s = settings([]);
  assert.throws(() => planStopTimes([], at, [], [], s), /no leg/);
  assert.throws(() => planStopTimes([60], at, [], [null], s), /kinds/);
  assert.throws(() => planStopTimes([60], at, ['destination'], [], s), /promised/);
  assert.throws(() => planStopTimes([-1], at, ['destination'], [null], s), /leg/);
  assert.throws(() => planStopTimes([1.5], at, ['destination'], [null], s), /leg/);
  assert.throws(() => planStopTimes([86_401], at, ['destination'], [null], s), /leg/);
  assert.throws(() => planStopTimes([60], at, ['origin' as StopKind], [null], s), /kind/);
  assert.throws(() => planStopTimes([60], at, ['destination'], [at], s), /pickup/);
  assert.throws(
    () => planStopTimes([60], new Date(Number.NaN), ['destination'], [null], s),
    /departure/,
  );
});

Deno.test('a factor table or a slice it cannot read fails closed, never as free flow', () => {
  const at = new Date('2026-10-06T07:20:00+03:00');
  const broken = (factors: unknown): EtaSettings => ({
    ...settings([]),
    factors: factors as TodFactors,
  });
  assert.throws(() => todFactor(at, broken({ windows: [], otherwise: 'fast' })), /invalid_state/);
  assert.throws(() => todFactor(at, broken({ otherwise: 1.05 })), /invalid_state/);
  const noFactor = {
    windows: [{ days: [2], start: '07:00', end: '08:00', factor: null }],
    otherwise: 1.05,
  };
  assert.throws(() => todFactor(at, broken(noFactor)), /invalid_state/);
  const tooBig = {
    windows: [{ days: [2], start: '07:00', end: '08:00', factor: 9 }],
    otherwise: 1.05,
  };
  assert.throws(() => todFactor(at, broken(tooBig)), /invalid_state/);
  assert.throws(
    () => planStopTimes([3600], at, ['destination'], [null], { ...settings([]), sliceS: 0 }),
    /invalid_state/,
  );
});

Deno.test('a window it cannot read the way the SQL model does fails closed, wherever it is', () => {
  // review round 1: the two models must read one table the same way (06 §9's shape), or both refuse it
  const at = new Date('2026-10-06T07:20:00+03:00');
  const tue = { days: [2], start: '07:00', end: '08:30', factor: 1.8 };
  const withWindow = (w: unknown): EtaSettings => ({
    ...settings([]),
    factors: { windows: [tue, w], otherwise: 1.05 } as unknown as TodFactors,
  });
  const sat = { days: [6], start: '07:00', end: '08:00', factor: 1.2 };
  for (const bad of [
    { ...sat, start: '07:00:00' },
    { ...sat, end: '8:00' },
    null,
    { ...sat, days: ['6'] },
    { ...sat, days: [8] },
    { ...sat, days: [6.5] },
    { ...sat, start: '08:00', end: '07:00' },
    { ...sat, start: '24:00', end: '24:00' },
    { ...sat, factor: 3.5 },
    { ...sat, factor: 1.004999999999 },
    { ...sat, factor: 1.0049999999999997 },
  ])
    assert.throws(() => todFactor(at, withWindow(bad)), /invalid_state/, JSON.stringify(bad));
  assert.equal(todFactor(at, withWindow(sat)), 1.8);
  const midnight: EtaSettings = {
    ...settings([]),
    factors: {
      windows: [{ days: [2], start: '23:00', end: '24:00', factor: 1.3 }],
      otherwise: 1.05,
    },
  };
  assert.equal(todFactor(new Date('2026-10-06T23:59:59+03:00'), midnight), 1.3);
  const otherwise = (f: number): EtaSettings => ({
    ...settings([]),
    factors: { windows: [], otherwise: f },
  });
  assert.throws(() => todFactor(at, otherwise(1.0049999999999997)), /invalid_state/);
  assert.equal(todFactor(at, otherwise(1.1)), 1.1);
  // the JSON text the database sends: digits a double cannot hold are gone, as private.tod_factor reads them
  const parsed = (text: string): EtaSettings => ({
    ...settings([]),
    factors: JSON.parse(`{"windows": [], "otherwise": ${text}}`) as TodFactors,
  });
  assert.equal(todFactor(at, parsed('1.8000000000000001')), 1.8);
  assert.equal(todFactor(at, parsed('3.0000000000000001')), 3);
  assert.throws(() => todFactor(at, parsed('2.9999999999999996')), /invalid_state/);
  const tuesday = JSON.parse(
    '{"windows": [{"days": [2.0000000000000001], "start": "07:00", "end": "08:30", "factor": 1.8}], "otherwise": 1.05}',
  ) as TodFactors;
  assert.equal(todFactor(at, { ...settings([]), factors: tuesday }), 1.8);
  const legs = JSON.parse('[1200.0000000000001]') as number[];
  assert.deepEqual(
    planStopTimes(legs, at, ['destination'], [null], settings([])).map((d) => d.toISOString()),
    ['2026-10-06T04:56:00.000Z'],
  );
  assert.deepEqual(
    planStopTimes(JSON.parse('[1e-400]') as number[], at, ['destination'], [null], settings([])),
    [at],
  );
});
