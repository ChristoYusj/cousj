import { describe, expect, it } from 'vitest';
import { parsePublishQuote } from './trip-quote.ts';

const answer = {
  quote_id: '3f0c1c52-8a57-4d0e-9a52-0d5d3a1f7b11',
  expires_at: '2026-12-20T08:15:00+02:00',
  distance_m: 12345,
  duration_s: 1500,
  arrival_at: '2026-12-20T08:40:00+02:00',
  campus_eta_at: '2026-12-20T08:40:00+02:00',
  estimated: false,
  route: '_p~iF~ps|U_ulLnnqC',
};

const expected = {
  quoteId: answer.quote_id,
  expiresAt: answer.expires_at,
  distanceM: 12345,
  durationS: 1500,
  arrivalAt: answer.arrival_at,
  campusEtaAt: answer.campus_eta_at,
  estimated: false,
  route: answer.route,
};

describe('parsePublishQuote', () => {
  it('reads the answer into camelCase and drops unknown keys', () => {
    expect(parsePublishQuote({ ...answer, extra: 'x' })).toStrictEqual(expected);
  });

  it('keeps a null campus_eta_at', () => {
    expect(parsePublishQuote({ ...answer, campus_eta_at: null })).toStrictEqual({
      ...expected,
      campusEtaAt: null,
    });
  });

  it.each([
    ['non-uuid id', { quote_id: 'abc' }],
    ['negative distance', { distance_m: -1 }],
    ['fractional distance', { distance_m: 1.5 }],
    ['negative duration', { duration_s: -2 }],
    ['fractional duration', { duration_s: 0.5 }],
    ['instant without offset', { expires_at: '2026-12-20T08:15:00' }],
    ['arrival without offset', { arrival_at: '2026-12-20T08:15:00' }],
    ['eta without offset', { campus_eta_at: '2026-12-20T08:15:00' }],
    ['route not a string', { route: 5 }],
    ['estimated not boolean', { estimated: 'no' }],
  ])('refuses %s', (_name, patch) => {
    expect(parsePublishQuote({ ...answer, ...patch })).toBeNull();
  });

  it.each(Object.keys(answer))('refuses an answer without %s', (key) => {
    const rest: Record<string, unknown> = { ...answer };
    Reflect.deleteProperty(rest, key);
    expect(parsePublishQuote(rest)).toBeNull();
  });

  it('refuses what is not an object', () => {
    expect(parsePublishQuote(null)).toBeNull();
    expect(parsePublishQuote('x')).toBeNull();
  });
});
