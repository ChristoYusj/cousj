// The console's one date-time formatter (design 06 §8.2, R-10): the Beirut time in a <time> that carries
// the ISO instant and a "Beirut" title, and, when the caller gives `now`, the relative age the queues show
// ("3 h ago"). A value that is not an instant renders nothing.
import { useTranslation } from 'react-i18next';
import { type Age, formatBeirut, relativeAge } from './date-time';

export function DateTime({ at, now }: { at: Date | string; now?: Date }) {
  const { t } = useTranslation();
  const instant = new Date(at);
  if (Number.isNaN(instant.getTime())) return null;
  const age = now === undefined ? null : relativeAge(instant, now);
  const ageText = (value: Age): string => {
    switch (value.unit) {
      case 'minutes':
        return t('console.dateTime.age.minutes', { count: value.count });
      case 'hours':
        return t('console.dateTime.age.hours', { count: value.count });
      case 'days':
        return t('console.dateTime.age.days', { count: value.count });
    }
  };
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <time dateTime={instant.toISOString()} title={t('console.dateTime.beirut')}>
        {formatBeirut(instant)}
      </time>
      {age === null ? null : (
        <span className="text-muted-foreground">
          {t('console.dateTime.ago', { age: ageText(age) })}
        </span>
      )}
    </span>
  );
}
