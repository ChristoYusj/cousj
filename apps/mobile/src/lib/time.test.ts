// lib/time.ts (05 §4.3, 07 §8.4; B30): the clock texts of the app. Every time is written in Asia/Beirut
// whatever zone the device is in, a range with a thin space on each side of the en dash and kept on one
// line, and the pickup range is the later of the ETA and the promised pickup, ± 2 min.
import { calendarDaysBetween, formatDate, formatTime, formatTimeRange, pickupRange } from './time';

const THIN = '\u2009';
const JOINER = '\u2060';
const DASH = '\u2013';
const at = (iso: string) => new Date(iso);

describe('formatTime (05 §4.3: always Asia/Beirut, 24-hour, leading zero)', () => {
  it('writes a summer instant in Beirut time (UTC+3)', () => {
    expect(formatTime(at('2026-10-05T04:39:00Z'))).toBe('07:39');
  });

  it('writes a winter instant in Beirut time (UTC+2)', () => {
    expect(formatTime(at('2026-12-01T05:30:00Z'))).toBe('07:30');
  });

  it('writes the hours of the afternoon and of midnight on 24 hours', () => {
    expect(formatTime(at('2026-10-05T14:30:00Z'))).toBe('17:30');
    expect(formatTime(at('2026-10-05T21:05:00Z'))).toBe('00:05');
  });

  it('does not depend on the device zone', () => {
    // Jest gives the tests a copy of process.env, so TZ cannot move the zone here: the device zone is
    // played by an Intl.DateTimeFormat that falls back to it, as the real one does. time.ts builds its
    // formatter at import, so it is loaded afresh under each zone.
    const Real = Intl.DateTimeFormat;
    for (const zone of ['UTC', 'America/New_York', 'Asia/Tokyo']) {
      const device = jest
        .spyOn(Intl, 'DateTimeFormat')
        .mockImplementation((locale, options) => new Real(locale, { timeZone: zone, ...options }));
      try {
        jest.isolateModules(() => {
          const fresh = jest.requireActual<typeof import('./time')>('./time');
          expect(fresh.formatTime(at('2026-10-05T04:39:00Z'))).toBe('07:39');
        });
        expect(device).toHaveBeenCalledTimes(1);
      } finally {
        device.mockRestore();
      }
    }
  });
});

describe('formatTimeRange (07 §8.4, S0-63)', () => {
  const range = formatTimeRange(at('2026-10-05T04:39:00Z'), at('2026-10-05T04:43:00Z'));

  it('joins the two times with an en dash, a thin space on each side', () => {
    expect(range.replaceAll(JOINER, '')).toBe(`07:39${THIN}${DASH}${THIN}07:43`);
  });

  it('keeps the range on one line: a word joiner after each thin space', () => {
    expect(range).toBe(`07:39${THIN}${JOINER}${DASH}${THIN}${JOINER}07:43`);
  });

  it('is never the closed form, and never carries "≈"', () => {
    expect(range).not.toContain(`07:39${DASH}07:43`);
    expect(range).not.toContain('≈');
  });
});

describe('pickupRange (05 §4.3, 07 §5.5, 04 D4-17: the centre ± 2 min)', () => {
  const texts = (range: { from: Date; to: Date }) => [formatTime(range.from), formatTime(range.to)];

  it('centres on the ETA when it is later than the promised pickup', () => {
    const range = pickupRange(at('2026-10-05T04:41:00Z'), at('2026-10-05T04:38:00Z'));
    expect(texts(range)).toEqual(['07:39', '07:43']);
  });

  it('centres on the promised pickup when the ETA is earlier: never more than 2 min before it', () => {
    const range = pickupRange(at('2026-10-05T04:33:00Z'), at('2026-10-05T04:41:00Z'));
    expect(texts(range)).toEqual(['07:39', '07:43']);
  });

  it('centres on the quoted ETA for a prospect, who has no promised pickup yet', () => {
    expect(texts(pickupRange(at('2026-10-05T04:41:00Z')))).toEqual(['07:39', '07:43']);
  });

  it('rounds the centre to the whole minute, the half upwards', () => {
    expect(texts(pickupRange(at('2026-10-05T04:41:29Z')))).toEqual(['07:39', '07:43']);
    expect(texts(pickupRange(at('2026-10-05T04:40:30Z')))).toEqual(['07:39', '07:43']);
  });

  it('gives whole minutes, 4 minutes apart', () => {
    const range = pickupRange(at('2026-10-05T04:41:10.500Z'));
    expect(range.from.toISOString()).toBe('2026-10-05T04:39:00.000Z');
    expect(range.to.getTime() - range.from.getTime()).toBe(4 * 60_000);
  });
});

// B35: the chat's day separators and list times. 00:30 in Beirut on Mon 12 Oct is still Sun 11 Oct in UTC.
const MORNING = at('2026-10-12T04:30:00Z'); // Mon 12 Oct, 07:30 in Beirut
const JUST_AFTER_MIDNIGHT = at('2026-10-11T21:30:00Z'); // Mon 12 Oct, 00:30 in Beirut
const LATE_EVENING = at('2026-10-11T20:50:00Z'); // Sun 11 Oct, 23:50 in Beirut

describe('formatDate (05 §4.3: weekday, day and month, in Beirut)', () => {
  it('writes the Beirut calendar day', () => {
    expect(formatDate(MORNING)).toBe('Mon 12 Oct');
    expect(formatDate(JUST_AFTER_MIDNIGHT)).toBe('Mon 12 Oct');
    expect(formatDate(LATE_EVENING)).toBe('Sun 11 Oct');
  });
});

describe('calendarDaysBetween (Beirut calendar days, not 24-hour spans)', () => {
  it('counts 0 within one Beirut day, even across UTC midnight', () => {
    expect(calendarDaysBetween(JUST_AFTER_MIDNIGHT, MORNING)).toBe(0);
  });

  it('counts 1 for the Beirut day before, though less than 24 hours passed', () => {
    expect(calendarDaysBetween(LATE_EVENING, JUST_AFTER_MIDNIGHT)).toBe(1);
  });

  it('counts whole days across the end of summer time (Sun 25 Oct 2026)', () => {
    expect(calendarDaysBetween(MORNING, at('2026-10-26T05:30:00Z'))).toBe(14);
  });
});

describe('formatDate and calendarDaysBetween do not depend on the device zone', () => {
  it('give the Beirut day under any device zone', () => {
    // The device zone is played as in formatTime's test above.
    const Real = Intl.DateTimeFormat;
    for (const zone of ['UTC', 'America/New_York', 'Asia/Tokyo']) {
      const device = jest
        .spyOn(Intl, 'DateTimeFormat')
        .mockImplementation((locale, options) => new Real(locale, { timeZone: zone, ...options }));
      try {
        jest.isolateModules(() => {
          const fresh = jest.requireActual<typeof import('./time')>('./time');
          expect(fresh.formatDate(JUST_AFTER_MIDNIGHT)).toBe('Mon 12 Oct');
          expect(fresh.calendarDaysBetween(LATE_EVENING, JUST_AFTER_MIDNIGHT)).toBe(1);
        });
      } finally {
        device.mockRestore();
      }
    }
  });
});
