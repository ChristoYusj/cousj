// The ETA model of 04 §3.4 in TypeScript, for trip-quote (B15 part 3a): the twin of private.plan_stop_times; the
// golden cases of 04 §3.8 (packages/test-fixtures/golden/eta.json) keep the two in step. Pure: the factor table,
// the slice, the dwell and the holiday calendar come in as settings, so it does no I/O. Times are read in
// Asia/Beirut whatever the runtime's zone; seconds are whole and rounded up, in integer arithmetic (a factor is
// read to two decimals, as the SQL rounds it), so the two models agree to the second.

export type StopKind = 'pickup' | 'dropoff' | 'destination';

export interface TodWindow {
  days: number[];
  start: string;
  end: string;
  factor: number;
}

export interface TodFactors {
  windows: TodWindow[];
  otherwise: number;
}

export interface EtaSettings {
  /** `eta.tod_factors` */
  factors: TodFactors;
  /** `eta.long_leg_slice_s` */
  sliceS: number;
  /** `trip.pickup_dwell_s` */
  dwellS: number;
  /** An all-campus public or USJ holiday on this Beirut date (YYYY-MM-DD): the day counts as a Sunday. */
  isHoliday: (beirutDate: string) => boolean;
}

const KINDS: readonly string[] = ['pickup', 'dropoff', 'destination'];
const MAX_LEG_S = 86_400;

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Beirut',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
  weekday: 'short',
});
const ISO_DAY: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };

function local(at: Date): { date: string; isoDay: number; second: number } {
  const p = Object.fromEntries(PARTS.formatToParts(at).map((x) => [x.type, x.value]));
  const n = (key: string): number => Number(p[key]);
  return {
    date: `${p['year'] ?? ''}-${p['month'] ?? ''}-${p['day'] ?? ''}`,
    isoDay: ISO_DAY[p['weekday'] ?? ''] ?? 0,
    second: n('hour') * 3600 + n('minute') * 60 + n('second'),
  };
}

const pad = (n: number): string => String(n).padStart(2, '0');

/** The Beirut date, ISO day (1 Monday … 7 Sunday) and HH:MM of an instant. */
export function beirutDay(at: Date): { date: string; isoDay: number; time: string } {
  const l = local(at);
  return {
    date: l.date,
    isoDay: l.isoDay,
    time: `${pad(Math.floor(l.second / 3600))}:${pad(Math.floor((l.second % 3600) / 60))}`,
  };
}

/** "HH:MM" as seconds of the day, or NaN. */
function secondOf(hhmm: unknown): number {
  const m = typeof hhmm === 'string' ? /^(\d{2}):(\d{2})$/.exec(hhmm) : null;
  return m === null ? Number.NaN : Number(m[1]) * 3600 + Number(m[2]) * 60;
}

function brokenTable(): never {
  throw new Error('invalid_state: eta.tod_factors cannot be read');
}

/** The factor in hundredths (a factor has two decimals, 1.00–3.00), as the SQL model rounds it. */
function hundredths(factor: unknown): number {
  if (typeof factor !== 'number' || !(factor >= 1 && factor <= 3)) brokenTable();
  return Math.round(Number((factor * 100).toPrecision(12)));
}

function factorHundredths(at: Date, s: EtaSettings): number {
  const l = local(at);
  const day = s.isHoliday(l.date) ? 7 : l.isoDay;
  if (!Array.isArray(s.factors.windows)) brokenTable();
  const hit = s.factors.windows.find(
    (w) =>
      Array.isArray(w.days) &&
      w.days.includes(day) &&
      l.second >= secondOf(w.start) &&
      l.second < secondOf(w.end),
  );
  return hundredths(hit === undefined ? s.factors.otherwise : hit.factor);
}

/** The time-of-day factor at an instant (04 §3.4). */
export function todFactor(at: Date, s: EtaSettings): number {
  return factorHundredths(at, s) / 100;
}

/** d seconds at the factor of `at`, rounded up to a whole second, with no floating-point drift. */
function scaled(d: number, at: Date, s: EtaSettings): number {
  return Math.ceil((d * factorHundredths(at, s)) / 100);
}

/** 04 §3.4 leg_end: the end of a leg of d free-flow seconds that starts at t. */
export function legEnd(t: Date, d: number, s: EtaSettings): Date {
  if (!Number.isInteger(s.sliceS) || s.sliceS < 1)
    throw new Error('invalid_state: eta.long_leg_slice_s cannot be read');
  if (d <= 3 * s.sliceS) return new Date(t.getTime() + scaled(d, t, s) * 1000);
  let at = t;
  for (let left = d; left > 0; left -= Math.min(left, s.sliceS))
    at = new Date(at.getTime() + scaled(Math.min(left, s.sliceS), at, s) * 1000);
  return at;
}

function invalid(field: string, rule: string): never {
  throw new Error(`invalid_input: ${field} ${rule}`);
}

/**
 * 04 §3.4: the planned arrival at each stop after the origin. Leg i is the free-flow seconds that end at stop i;
 * kinds and promises (null where none) come one per leg. The last arrival is the trip's planned arrival.
 */
export function planStopTimes(
  legs: number[],
  departureAt: Date,
  kinds: StopKind[],
  promised: (Date | null)[],
  s: EtaSettings,
): Date[] {
  if (legs.length === 0) invalid('legs', 'required (no leg)');
  if (kinds.length !== legs.length) invalid('kinds', 'one_per_leg');
  if (promised.length !== legs.length) invalid('promised', 'one_per_leg');
  if (Number.isNaN(departureAt.getTime())) invalid('departure_at', 'required');
  legs.forEach((leg, i) => {
    if (!Number.isInteger(leg) || leg < 0 || leg > MAX_LEG_S) invalid('legs', 'seconds');
    if (!KINDS.includes(kinds[i] ?? '')) invalid('kinds', 'stop_kind');
    if (promised[i] != null && kinds[i] !== 'pickup') invalid('promised', 'pickup_only');
  });
  const out: Date[] = [];
  let t = departureAt;
  legs.forEach((leg, i) => {
    let at = legEnd(t, leg, s);
    const promise = promised[i];
    if (promise != null && promise.getTime() > at.getTime()) at = promise; // the driver waits, never earlier
    out.push(at);
    const dwell = kinds[i] === 'pickup' || kinds[i] === 'dropoff' ? s.dwellS : 0;
    t = new Date(at.getTime() + dwell * 1000);
  });
  return out;
}
