// A trip's day as the sheets write it (05 §4.3; B31): "Today" and "Tomorrow" by the Beirut calendar, else
// "Mon 12 Oct", read "Monday 12 October" (`spoken`). The clock is the caller's `now`: nothing reads it here.
import type { TFunction } from 'i18next';
import { calendarDaysBetween, formatDate, formatSpokenDate } from '../../lib/time';

export function tripDay(t: TFunction, at: Date, now: Date, spoken = false): string {
  const days = calendarDaysBetween(now, at);
  if (days === 0) return t('common.day.today');
  if (days === 1) return t('common.day.tomorrow');
  return spoken ? formatSpokenDate(at) : formatDate(at);
}
