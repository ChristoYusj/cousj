// The console's date-time texts (design 06 §8.2, R-10): Asia/Beirut whatever the PC's zone, through Intl
// only, as the app's lib/time.ts does (no date library: decisions log, B18b). Each function takes its
// instants as arguments: nothing here reads the clock.

// en-GB with the 23-hour cycle; the parts are joined by hand, since en-GB writes "Mon, 12 Oct 2026, 07:30".
const BEIRUT = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Beirut',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** An instant in Beirut: "Mon 12 Oct 2026, 07:30" (06 §8.2). */
export function formatBeirut(at: Date): string {
  const parts = BEIRUT.formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((piece) => piece.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')} ${part('year')}, ${part('hour')}:${part('minute')}`;
}

export interface Age {
  unit: 'minutes' | 'hours' | 'days';
  count: number;
}

/**
 * How long ago `at` was, in real time, in the largest whole unit: at least 1 minute, minutes under an
 * hour, hours under a day, then days. An instant after `now` has no age.
 */
export function relativeAge(at: Date, now: Date): Age | null {
  const elapsed = now.getTime() - at.getTime();
  if (elapsed < 0) return null;
  if (elapsed < HOUR) return { unit: 'minutes', count: Math.max(1, Math.floor(elapsed / MINUTE)) };
  if (elapsed < DAY) return { unit: 'hours', count: Math.floor(elapsed / HOUR) };
  return { unit: 'days', count: Math.floor(elapsed / DAY) };
}
