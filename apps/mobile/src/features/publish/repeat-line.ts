// The day of a trip as M20 and M21 write it (05 M20, M21, S0-103): "Tue 15 Dec" for a one-off trip; for a
// weekly trip (B29) "Tue 15 Dec, then every Tuesday", or "Every Tuesday" when its series made no date yet.
import type { TFunction } from 'i18next';
import { formatDate, formatWeekday } from '../../lib/time';
import { beirutInstant, type LocalDate } from './when';

export function repeatLine(t: TFunction, day: LocalDate, weekly: boolean, dayMade = true): string {
  const noon = beirutInstant(day, '12:00');
  const date = formatDate(noon);
  if (!weekly) return date;
  const weekday = formatWeekday(noon, 'long');
  return dayMade
    ? t('publish.repeat.fromDay', { date, weekday })
    : t('publish.repeat.every', { weekday });
}
