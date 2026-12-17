// The publish days in business time (05 M18 "today … +7 days"; 03 §1.6 `trip.publish_horizon`, DL-6): the
// Beirut date of an instant, the days the chips offer, and the instant of a Beirut date and time, across the
// two clock changes of 2026 (summer UTC+3 from Sun 29 Mar, winter UTC+2 from Sun 25 Oct).
import { addDays, beirutDate, beirutInstant, isoWeekday, publishDays, weekdayName } from '../when';

describe('beirutDate', () => {
  it('is the Beirut date, not the UTC one: 22:30 UTC on 12 Oct is 13 Oct there', () => {
    expect(beirutDate(new Date('2026-10-12T22:30:00Z'))).toBe('2026-10-13');
  });

  it('is the same date before Beirut midnight: 20:30 UTC on 12 Oct is 23:30 there', () => {
    expect(beirutDate(new Date('2026-10-12T20:30:00Z'))).toBe('2026-10-12');
  });
});

describe('addDays', () => {
  it('crosses the end of a month and of a year', () => {
    expect(addDays('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('publishDays', () => {
  it('offers today and the next 7 days, in order, from the Beirut date', () => {
    expect(publishDays(new Date('2026-10-28T22:30:00Z'), 7)).toEqual([
      '2026-10-29',
      '2026-10-30',
      '2026-10-31',
      '2026-11-01',
      '2026-11-02',
      '2026-11-03',
      '2026-11-04',
      '2026-11-05',
    ]);
  });
});

describe('beirutInstant', () => {
  it('reads 07:30 on Mon 12 Oct in summer time (UTC+3)', () => {
    expect(beirutInstant('2026-10-12', '07:30')).toEqual(new Date('2026-10-12T04:30:00Z'));
  });

  it('reads 07:30 on Tue 1 Dec in winter time (UTC+2)', () => {
    expect(beirutInstant('2026-12-01', '07:30')).toEqual(new Date('2026-12-01T05:30:00Z'));
  });

  it('takes each side of the October change: Sat 24 at UTC+3, Sun 25 at UTC+2', () => {
    expect(beirutInstant('2026-10-24', '07:30')).toEqual(new Date('2026-10-24T04:30:00Z'));
    expect(beirutInstant('2026-10-25', '07:30')).toEqual(new Date('2026-10-25T05:30:00Z'));
  });

  it('takes the March change: Sun 29 Mar 07:30 is already summer time', () => {
    expect(beirutInstant('2026-03-29', '07:30')).toEqual(new Date('2026-03-29T04:30:00Z'));
  });

  // On the eve of each change the first guess reads the offset after midnight, the wrong side: only the
  // second step brings the answer back (both values checked against Intl's Asia/Beirut).
  it('reads 22:30 on Sat 28 Mar, the eve of summer time, at UTC+2', () => {
    expect(beirutInstant('2026-03-28', '22:30')).toEqual(new Date('2026-03-28T20:30:00Z'));
  });

  it('reads 22:30 on Sat 24 Oct, the eve of winter time, at UTC+3', () => {
    expect(beirutInstant('2026-10-24', '22:30')).toEqual(new Date('2026-10-24T19:30:00Z'));
  });
});

describe('isoWeekday and weekdayName (05 M16 "Every Monday"; 03 §4.2 p_repeat.weekdays, 1 = Monday … 7 = Sunday)', () => {
  it('numbers a Beirut date Monday 1 to Sunday 7', () => {
    expect(isoWeekday('2026-12-21')).toBe(1);
    expect(isoWeekday('2026-12-22')).toBe(2);
    expect(isoWeekday('2026-12-27')).toBe(7);
    expect(isoWeekday('2026-12-28')).toBe(1);
  });

  it('names the weekday in full, whatever the phone zone is', () => {
    expect(weekdayName('2026-12-21')).toBe('Monday');
    expect(weekdayName('2026-12-27')).toBe('Sunday');
  });
});
