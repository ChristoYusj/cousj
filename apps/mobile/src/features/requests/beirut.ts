// TEMPORARY. Replaced by `src/lib/time.ts` (B30, local branch step/b30-trip-card): right after that merges,
// beirutTime becomes its formatTime, beirutDay moves into it as a new export, the invite's pickup range
// takes its formatTimeRange, and this file is deleted (decisions log, B33). Until then: the Requests cards' day and
// time, always in Beirut whatever the device zone (05 §4.3: Intl.DateTimeFormat 'en-GB', Asia/Beirut).
const ZONE = 'Asia/Beirut';
const DAY = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});
const TIME = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** "Mon 12 Oct", built from the parts, so no engine's comma or order slips in. */
export function beirutDay(iso: string): string {
  const parts = DAY.formatToParts(new Date(iso));
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((each) => each.type === type)?.value ?? '';
  return `${part('weekday')} ${part('day')} ${part('month')}`;
}

/** "07:55", 24-hour, no seconds. */
export function beirutTime(iso: string): string {
  return TIME.format(new Date(iso));
}
