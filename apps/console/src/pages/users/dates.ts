// The Users pages' date text (design 06 §8.2): the server already cut the date to a Beirut month ("2026-09"), so
// this only spells it out, with no clock and no zone.
const MONTH = new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'long' });

function at(year: string, month: string): Date {
  return new Date(Date.UTC(Number(year), Number(month) - 1, 1));
}

/** "2026-09" as "September 2026"; a value that is not a month is returned as it came. */
export function formatMonth(value: string): string {
  const [year, month] = value.split('-');
  if (year === undefined || month === undefined) return value;
  return `${MONTH.format(at(year, month))} ${year}`;
}
