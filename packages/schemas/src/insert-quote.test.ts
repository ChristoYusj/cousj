import { describe, expect, it } from 'vitest';
import { parseInsertQuote } from './insert-quote.ts';

// trip-quote's answer in mode insert (B15 part 5b; supabase/functions/trip-quote/insert.ts `view`).
const ORIGIN = {
  seq: 0,
  kind: 'origin',
  stop_id: '7b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b44',
  eta_at: '2026-12-21T05:20:00.000Z',
};
const NEW_STOP = { seq: 1, kind: 'pickup', stop_id: null, eta_at: '2026-12-21T05:31:00.000Z' };
const CAMPUS = {
  seq: 2,
  kind: 'destination',
  stop_id: '8b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b55',
  eta_at: '2026-12-21T05:58:00.000Z',
};

const answer = {
  quote_id: '3f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b11',
  expires_at: '2026-12-21T05:20:00.000Z',
  route_version: 2,
  detour_s: 190,
  detour_m: 1400,
  new_stop_eta_at: '2026-12-21T05:31:00.000Z',
  campus_eta_at: '2026-12-21T05:58:00.000Z',
  breaks_promise: true,
  late_by_s: 181,
  shifts: [{ stop_id: '6b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b33', shift_s: 190 }],
  estimated: false,
  route: '_p~iF~ps|U_ulLnnqC',
  stops: [ORIGIN, NEW_STOP, CAMPUS],
};

const expected = {
  quoteId: answer.quote_id,
  expiresAt: answer.expires_at,
  routeVersion: 2,
  detourS: 190,
  detourM: 1400,
  newStopEtaAt: answer.new_stop_eta_at,
  campusEtaAt: answer.campus_eta_at,
  breaksPromise: true,
  lateByS: 181,
  estimated: false,
  route: answer.route,
  stops: [
    { seq: 0, kind: 'origin', stopId: ORIGIN.stop_id, etaAt: ORIGIN.eta_at },
    { seq: 1, kind: 'pickup', stopId: null, etaAt: NEW_STOP.eta_at },
    {
      seq: 2,
      kind: 'destination',
      stopId: CAMPUS.stop_id,
      etaAt: CAMPUS.eta_at,
    },
  ],
};

describe('parseInsertQuote', () => {
  it('reads the answer into camelCase; the shifts and unknown keys stay behind', () => {
    expect(parseInsertQuote({ ...answer, extra: 'x' })).toStrictEqual(expected);
  });

  it('keeps a trip from the campus: no campus arrival, no promise', () => {
    const from = {
      ...answer,
      campus_eta_at: null,
      breaks_promise: false,
      late_by_s: null,
      stops: [ORIGIN, { ...NEW_STOP, kind: 'dropoff' }, CAMPUS],
    };
    expect(parseInsertQuote(from)).toMatchObject({
      campusEtaAt: null,
      breaksPromise: false,
      lateByS: null,
    });
  });

  it('keeps a stop inside the promise: late by 0', () => {
    expect(parseInsertQuote({ ...answer, breaks_promise: false, late_by_s: 0 })).toMatchObject({
      breaksPromise: false,
      lateByS: 0,
    });
  });

  it.each([
    ['non-uuid id', { quote_id: 'abc' }],
    ['instant without offset', { expires_at: '2026-12-21T05:20:00' }],
    ['new stop time without offset', { new_stop_eta_at: '2026-12-21T05:31:00' }],
    ['negative route version', { route_version: -1 }],
    ['fractional detour', { detour_s: 1.5 }],
    ['negative detour', { detour_m: -3 }],
    ['estimated not boolean', { estimated: 'no' }],
    ['route not a string', { route: 5 }],
    ['a broken promise late by nothing', { late_by_s: 0 }],
    ['a broken promise with no promise', { late_by_s: null }],
    ['a broken promise with no campus arrival', { campus_eta_at: null }],
    ['a late stop not marked as breaking', { breaks_promise: false }],
    ['fewer than three stops', { stops: answer.stops.slice(0, 2) }],
    ['an unknown stop kind', { stops: [ORIGIN, { ...NEW_STOP, kind: 'via' }, CAMPUS] }],
    ['a stop id that is not a uuid', { stops: [{ ...ORIGIN, stop_id: 'x' }, NEW_STOP, CAMPUS] }],
    [
      'no new stop',
      {
        stops: [ORIGIN, { ...NEW_STOP, stop_id: ORIGIN.stop_id }, CAMPUS],
      },
    ],
  ])('refuses %s', (_name, patch) => {
    expect(parseInsertQuote({ ...answer, ...patch })).toBeNull();
  });

  it.each([
    [
      'a pickup with no campus arrival',
      { campus_eta_at: null, breaks_promise: false, late_by_s: null },
    ],
    [
      'a drop-off with a campus arrival',
      { stops: [ORIGIN, { ...NEW_STOP, kind: 'dropoff' }, CAMPUS] },
    ],
    ["a campus arrival that is not the last stop's", { campus_eta_at: '2026-12-21T05:59:00.000Z' }],
    ["a new stop time that is not the new stop's", { new_stop_eta_at: '2026-12-21T05:32:00.000Z' }],
  ])('refuses times that do not hold together: %s', (_name, patch) => {
    expect(parseInsertQuote({ ...answer, ...patch })).toBeNull();
  });

  // The stop-structure refusals (#341's critique, low 1): each is refused for its structure alone, the times
  // and the promise stay valid.
  describe('refuses stops that do not hold together', () => {
    const at = (minutes: number) => new Date(Date.UTC(2026, 11, 21, 5, minutes)).toISOString();
    const id = (n: number) => `9b0c1c52-8a57-4d0e-9a52-0d5d3a1f7b${String(n).padStart(2, '0')}`;
    /** A stop with its own id and time, in order. */
    const existing = (seq: number, kind: string) => ({
      seq,
      kind,
      stop_id: id(seq),
      eta_at: at(20 + seq * 3),
    });
    /**
     * A from-campus quote of n stops (a drop-off, so no campus arrival and no promise): origin, the others as
     * pickups with the new drop-off at newAt, then the destination. Nothing but the stops can be wrong.
     */
    const quote = (n: number, newAt: number) => {
      const kind = (i: number) =>
        i === 0 ? 'origin' : i === n - 1 ? 'destination' : i === newAt ? 'dropoff' : 'pickup';
      const stops = Array.from({ length: n }, (_, i) => ({
        ...existing(i, kind(i)),
        ...(i === newAt ? { stop_id: null } : {}),
      }));
      return {
        ...answer,
        new_stop_eta_at: stops[newAt]?.eta_at,
        campus_eta_at: null,
        breaks_promise: false,
        late_by_s: null,
        stops,
      };
    };

    it('accepts the valid shapes these cases bend, from three to six stops', () => {
      for (const n of [3, 4, 5, 6]) {
        expect(parseInsertQuote(quote(n, 1))).not.toBeNull();
      }
    });

    it('refuses the new stop first', () => {
      expect(parseInsertQuote(quote(4, 0))).toBeNull();
    });

    it('refuses the new stop last', () => {
      expect(parseInsertQuote(quote(4, 3))).toBeNull();
    });

    it('refuses two stops without an id', () => {
      const two = quote(5, 1);
      two.stops[2] = { ...existing(2, 'dropoff'), stop_id: null };
      expect(parseInsertQuote(two)).toBeNull();
    });

    it('refuses stops whose seq is out of order', () => {
      const shuffled = quote(4, 1);
      const [a, b, c, d] = shuffled.stops;
      shuffled.stops = [a, c, b, d] as typeof shuffled.stops;
      expect(parseInsertQuote(shuffled)).toBeNull();
    });

    it('refuses seven stops', () => {
      expect(parseInsertQuote(quote(7, 1))).toBeNull();
    });

    it('refuses a first stop that is not the origin and a last that is not the destination', () => {
      const first = quote(4, 1);
      first.stops[0] = { ...existing(0, 'pickup') };
      expect(parseInsertQuote(first)).toBeNull();
      const last = quote(4, 1);
      last.stops[3] = { ...existing(3, 'dropoff') };
      expect(parseInsertQuote(last)).toBeNull();
    });

    it('refuses an origin or a destination in the middle', () => {
      const middle = quote(4, 1);
      middle.stops[2] = { ...existing(2, 'destination') };
      expect(parseInsertQuote(middle)).toBeNull();
      const again = quote(4, 1);
      again.stops[2] = { ...existing(2, 'origin') };
      expect(parseInsertQuote(again)).toBeNull();
    });
  });

  it('reads the same instant written with an offset', () => {
    expect(
      parseInsertQuote({ ...answer, campus_eta_at: '2026-12-21T07:58:00+02:00' }),
    ).not.toBeNull();
  });

  it.each(Object.keys(answer).filter((key) => key !== 'shifts'))(
    'refuses an answer without %s',
    (key) => {
      const rest: Record<string, unknown> = { ...answer };
      Reflect.deleteProperty(rest, key);
      expect(parseInsertQuote(rest)).toBeNull();
    },
  );

  it('refuses what is not an object', () => {
    expect(parseInsertQuote(null)).toBeNull();
    expect(parseInsertQuote('quote')).toBeNull();
  });
});
