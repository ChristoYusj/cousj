// The console's one date-time formatter (design 06 §8.2, R-10): Asia/Beirut whatever the PC's zone,
// "Mon 12 Oct 2026, 07:30", a <time> with the ISO instant and a "Beirut" title, and an optional relative
// age ("3 h ago"). The DST dates are 03 §1.5's: summer time ends Sun 25 Oct 2026 at 00:00 EEST (23:00 to
// 23:59 on Sat 24 Oct happens twice) and starts Sun 28 Mar 2027 at 00:00 EET (00:00 to 00:59 is skipped).
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../i18n';
import { DateTime } from './DateTime';
import { formatBeirut, relativeAge } from './date-time';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function renderIt(node: ReactNode): void {
  render(<I18nextProvider i18n={consoleI18n}>{node}</I18nextProvider>);
}

describe('formatBeirut (design 06 §8.2, 03 §1.5)', () => {
  it.each([
    ['the design example, summer time (UTC+3)', '2026-10-12T04:30:00Z', 'Mon 12 Oct 2026, 07:30'],
    ['winter time (UTC+2)', '2026-12-02T05:30:00Z', 'Wed 2 Dec 2026, 07:30'],
    [
      'a series day before the October change (03 §1.5)',
      '2026-10-23T04:25:00Z',
      'Fri 23 Oct 2026, 07:25',
    ],
    ['the same series after it (03 §1.5)', '2026-10-26T05:25:00Z', 'Mon 26 Oct 2026, 07:25'],
    ['the first 23:30 of Sat 24 Oct 2026 (EEST)', '2026-10-24T20:30:00Z', 'Sat 24 Oct 2026, 23:30'],
    [
      'the repeated 23:30 of Sat 24 Oct 2026 (EET)',
      '2026-10-24T21:30:00Z',
      'Sat 24 Oct 2026, 23:30',
    ],
    ['midnight after the repeated hour', '2026-10-24T22:00:00Z', 'Sun 25 Oct 2026, 00:00'],
    [
      'the last minute before the March 2027 change',
      '2027-03-27T21:59:00Z',
      'Sat 27 Mar 2027, 23:59',
    ],
    ['the next minute, past the skipped hour', '2027-03-27T22:00:00Z', 'Sun 28 Mar 2027, 01:00'],
    ['the last Sunday of March 2026 too', '2026-03-28T22:00:00Z', 'Sun 29 Mar 2026, 01:00'],
    [
      'a UTC evening that is already tomorrow in Beirut',
      '2026-10-12T21:30:00Z',
      'Tue 13 Oct 2026, 00:30',
    ],
    [
      'a UTC new year that is already 2027 in Beirut',
      '2026-12-31T22:30:00Z',
      'Fri 1 Jan 2027, 00:30',
    ],
  ])('writes %s', (_case, iso, text) => {
    expect(formatBeirut(new Date(iso))).toBe(text);
  });
});

describe('relativeAge (design 06 §8.2, queues)', () => {
  const now = new Date('2026-10-12T10:00:00Z');
  const ago = (ms: number) => new Date(now.getTime() - ms);

  it.each([
    ['just now', 0, { unit: 'minutes', count: 1 }],
    ['59 seconds', 59_000, { unit: 'minutes', count: 1 }],
    ['2 minutes', 2 * MINUTE, { unit: 'minutes', count: 2 }],
    ['59 min 59 s', HOUR - 1000, { unit: 'minutes', count: 59 }],
    ['one hour', HOUR, { unit: 'hours', count: 1 }],
    ['23 h 59 min', DAY - MINUTE, { unit: 'hours', count: 23 }],
    ['one day', DAY, { unit: 'days', count: 1 }],
    ['3 days 5 hours', 3 * DAY + 5 * HOUR, { unit: 'days', count: 3 }],
  ] as const)('gives %s', (_case, ms, age) => {
    expect(relativeAge(ago(ms), now)).toEqual(age);
  });

  it('counts real hours across the October change, not wall-clock ones', () => {
    // 22:30 EEST on Sat 24 Oct to 23:30 EET the same night: one hour of wall clock, two real ones.
    expect(relativeAge(new Date('2026-10-24T19:30:00Z'), new Date('2026-10-24T21:30:00Z'))).toEqual(
      {
        unit: 'hours',
        count: 2,
      },
    );
  });

  it('gives no age for an instant after now', () => {
    expect(relativeAge(new Date(now.getTime() + MINUTE), now)).toBeNull();
  });
});

describe('DateTime (design 06 §8.2, R-10)', () => {
  afterEach(() => {
    cleanup();
  });

  it('writes the Beirut time in a <time> with the ISO instant and a "Beirut" title', () => {
    renderIt(<DateTime at="2026-10-12T04:30:00Z" />);
    const time = screen.getByText('Mon 12 Oct 2026, 07:30');
    expect(time.tagName).toBe('TIME');
    expect(time.getAttribute('dateTime')).toBe('2026-10-12T04:30:00.000Z');
    expect(time.getAttribute('title')).toBe('Beirut');
  });

  it('takes a Date as well as an ISO string', () => {
    renderIt(<DateTime at={new Date('2026-10-12T04:30:00Z')} />);
    expect(screen.getByText('Mon 12 Oct 2026, 07:30')).toBeTruthy();
  });

  it('shows no age unless it is given now', () => {
    renderIt(<DateTime at="2026-10-12T04:30:00Z" />);
    expect(screen.queryByText(/ago$/)).toBeNull();
  });

  it.each([
    [MINUTE, '1 min ago'],
    [5 * MINUTE, '5 min ago'],
    [HOUR, '1 h ago'],
    [3 * HOUR, '3 h ago'],
    [DAY, '1 day ago'],
    [3 * DAY, '3 days ago'],
  ])('shows the age %d ms back as "%s"', (ms, text) => {
    const now = new Date('2026-10-12T10:00:00Z');
    renderIt(<DateTime at={new Date(now.getTime() - ms)} now={now} />);
    expect(screen.getByText(text)).toBeTruthy();
  });

  it('shows no age for an instant after now', () => {
    const now = new Date('2026-10-12T10:00:00Z');
    renderIt(<DateTime at="2026-10-12T11:00:00Z" now={now} />);
    expect(screen.getByText('Mon 12 Oct 2026, 14:00')).toBeTruthy();
    expect(screen.queryByText(/ago$/)).toBeNull();
  });

  it('renders nothing for a value that is not an instant', () => {
    renderIt(<DateTime at="not a date" />);
    expect(document.body.textContent).toBe('');
  });

  it.each([
    ['a UTC offset of zero', '2026-10-12T04:30:00+00:00'],
    ['the Beirut offset', '2026-10-12T07:30:00+03:00'],
    ['an offset without a colon', '2026-10-12T07:30:00.000+0300'],
  ])('takes an ISO string with %s, as PostgREST sends a timestamptz', (_case, iso) => {
    renderIt(<DateTime at={iso} />);
    expect(screen.getByText('Mon 12 Oct 2026, 07:30')).toBeTruthy();
  });

  // JavaScript reads an ISO string without its offset in the PC's own zone, so a staff PC outside Lebanon
  // would show another hour: such a string names no instant (review Q5-R1-5).
  it.each([
    ['a date and time without an offset', '2026-10-12T07:30:00'],
    ['a date alone', '2026-10-12'],
  ])('renders nothing for %s', (_case, text) => {
    renderIt(<DateTime at={text} />);
    expect(document.body.textContent).toBe('');
  });
});
