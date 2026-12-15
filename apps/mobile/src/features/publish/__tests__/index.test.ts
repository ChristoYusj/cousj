// The publish feature's public API (05 §2: another feature imports it only through its index.ts): the
// Beirut day helpers the find screens share with it (B30).
import { addDays, beirutDate, beirutInstant, publishDays } from '../index';

describe('the publish index', () => {
  it('exports the Beirut day helpers of when.ts', () => {
    const now = new Date('2026-10-12T06:41:00Z'); // 09:41 in Beirut
    expect(beirutDate(now)).toBe('2026-10-12');
    expect(addDays('2026-10-12', 1)).toBe('2026-10-13');
    expect(publishDays(now, 1)).toEqual(['2026-10-12', '2026-10-13']);
    expect(beirutInstant('2026-10-12', '12:00').toISOString()).toBe('2026-10-12T09:00:00.000Z');
  });
});
