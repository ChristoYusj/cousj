// The Requests tab's private Beirut formatter (05 §4.3: always Asia/Beirut, whatever the device zone;
// `Intl.DateTimeFormat('en-GB')`). The test runner's zone is not Beirut, so a formatter that read the
// device zone or UTC would fail here.
import { beirutDay, beirutTime } from '../beirut';

describe('beirutDay and beirutTime (05 §4.3)', () => {
  it('writes the day as weekday, day and month, in Beirut (UTC+3 in October)', () => {
    expect(beirutDay('2026-10-12T04:55:00Z')).toBe('Mon 12 Oct');
  });

  it("takes Beirut's day, not UTC's, late in the evening", () => {
    expect(beirutDay('2026-10-12T22:30:00Z')).toBe('Tue 13 Oct');
  });

  it('writes the time as 24-hour hours and minutes in Beirut, summer and winter', () => {
    expect(beirutTime('2026-10-12T04:55:00Z')).toBe('07:55');
    expect(beirutTime('2026-12-07T05:55:00Z')).toBe('07:55');
  });

  it('writes five past midnight as 00:05, never 24:05', () => {
    expect(beirutTime('2026-10-12T21:05:00Z')).toBe('00:05');
  });
});
