// The Requests cards' temporary Beirut formatter (05 §4.3: always Asia/Beirut, whatever the device zone;
// `Intl.DateTimeFormat('en-GB')`). This PC's Jest already runs in Beirut, so the device zone is played by an
// Intl.DateTimeFormat that falls back to another zone, as the real one does (lib/time.test.ts's pattern on
// step/b30-trip-card); beirut.ts builds its formatters at import, so it is loaded afresh under each zone.
import { beirutDay, beirutTime } from '../beirut';

const ZONES = ['UTC', 'America/New_York', 'Asia/Tokyo'];

/** Loads beirut.ts afresh with a device in `zone`, and returns what `read` gives. */
function onDeviceIn<T>(zone: string, read: (fresh: typeof import('../beirut')) => T): T {
  const Real = Intl.DateTimeFormat;
  const device = jest
    .spyOn(Intl, 'DateTimeFormat')
    .mockImplementation((locale, options) => new Real(locale, { timeZone: zone, ...options }));
  try {
    let value: T | undefined;
    jest.isolateModules(() => {
      value = read(jest.requireActual<typeof import('../beirut')>('../beirut'));
    });
    // Both formatters, the day's and the time's, went through the device's Intl.
    expect(device).toHaveBeenCalledTimes(2);
    return value as T;
  } finally {
    device.mockRestore();
  }
}

describe('beirutDay and beirutTime (05 §4.3)', () => {
  it('writes the day as weekday, day and month', () => {
    expect(beirutDay('2026-10-12T04:55:00Z')).toBe('Mon 12 Oct');
  });

  it('writes the time as 24-hour hours and minutes, summer and winter', () => {
    expect(beirutTime('2026-10-12T04:55:00Z')).toBe('07:55');
    expect(beirutTime('2026-12-07T05:55:00Z')).toBe('07:55');
  });

  it('writes five past midnight as 00:05, never 24:05', () => {
    expect(beirutTime('2026-10-12T21:05:00Z')).toBe('00:05');
  });

  it.each(ZONES)('on a device in %s, still writes Beirut time', (zone) => {
    expect(onDeviceIn(zone, (fresh) => fresh.beirutTime('2026-10-12T04:55:00Z'))).toBe('07:55');
  });

  it.each(ZONES)("on a device in %s, still takes Beirut's day late in the evening", (zone) => {
    // 22:30 UTC is 01:30 the next day in Beirut, 18:30 the same day in New York, 07:30 next day in Tokyo.
    expect(onDeviceIn(zone, (fresh) => fresh.beirutDay('2026-10-12T22:30:00Z'))).toBe('Tue 13 Oct');
  });
});
