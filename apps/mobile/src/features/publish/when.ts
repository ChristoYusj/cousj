// The publish days in business time (05 M18: one date, today … +7 days, `trip.publish_horizon`; 03 DL-6):
// the Beirut date of an instant, the days the chips offer, and the instant of a Beirut date and time. A
// Beirut date is "YYYY-MM-DD". Pure: the clock is an argument and the zone is named here, so nothing
// depends on the phone's zone; Lebanon's two clock changes are read from Intl's time-zone data.

import { formatWeekday } from '../../lib/time';

/** A Beirut calendar date, "YYYY-MM-DD". */
export type LocalDate = string;

const MINUTE_MS = 60_000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const WALL = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Beirut',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** The Beirut wall clock of an instant, as if it were UTC (whole minutes). */
function wallClockMs(ms: number): number {
  const parts = WALL.formatToParts(new Date(ms));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((entry) => entry.type === type)?.value);
  return Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'));
}

const pad = (value: number) => String(value).padStart(2, '0');
function isoDate(utcMs: number): LocalDate {
  const at = new Date(utcMs);
  return `${at.getUTCFullYear()}-${pad(at.getUTCMonth() + 1)}-${pad(at.getUTCDate())}`;
}
function utcMidnight(date: LocalDate): number {
  const [year, month, day] = date.split('-').map(Number);
  return Date.UTC(year ?? Number.NaN, (month ?? Number.NaN) - 1, day ?? Number.NaN);
}

/** The Beirut date of an instant. */
export function beirutDate(at: Date): LocalDate {
  return isoDate(wallClockMs(at.getTime()));
}

/** The date `days` after (or before) a date. */
export function addDays(date: LocalDate, days: number): LocalDate {
  return isoDate(utcMidnight(date) + days * DAY_MS);
}

/** Today in Beirut and the `horizonDays` days after it, in order (05 M18: today … +7). */
export function publishDays(now: Date, horizonDays: number): LocalDate[] {
  const today = beirutDate(now);
  return Array.from({ length: horizonDays + 1 }, (_, index) => addDays(today, index));
}

/** The instant of a Beirut date and time ("HH:MM"). */
export function beirutInstant(date: LocalDate, time: string): Date {
  const [hour, minute] = time.split(':').map(Number);
  const wall = utcMidnight(date) + ((hour ?? Number.NaN) * 60 + (minute ?? Number.NaN)) * MINUTE_MS;
  // The zone's offset at a first guess, then again at the answer: right on both sides of a clock change.
  const first = wall - (wallClockMs(wall) - wall);
  return new Date(wall - (wallClockMs(first) - first));
}

/** The weekday of a Beirut date, 1 = Monday … 7 = Sunday, as 03 §4.2's `p_repeat.weekdays` counts. */
export function isoWeekday(date: LocalDate): number {
  return new Date(utcMidnight(date)).getUTCDay() || 7;
}

/** The weekday of a Beirut date in words, "Monday" (05 S0-101: "Every Monday"). */
export function weekdayName(date: LocalDate): string {
  return formatWeekday(beirutInstant(date, '12:00'), 'long');
}
