// CampusFilter (design 06 §8.2, AC-19): a native select of the campuses by short name, in `sort` order, a closed
// campus marked "(closed)", and "All campuses" (null) first and by default. The choice lives in the caller's
// component state, never in the URL (R-5). A native select: keyboard and screen readers for free, and no
// runtime style (06 AC-6).
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

export interface CampusOption {
  id: string;
  shortName: string;
  active: boolean;
  sort: number;
}

export interface CampusFilterProps {
  campuses: readonly CampusOption[];
  value: string | null;
  onChange: (campusId: string | null) => void;
}

export function CampusFilter({ campuses, value, onChange }: CampusFilterProps) {
  const { t } = useTranslation();
  const id = useId();
  const sorted = [...campuses].sort((a, b) => a.sort - b.sort);
  return (
    <div className="flex items-center gap-2">
      <label htmlFor={id} className="text-sm font-medium">
        {t('console.campus.label')}
      </label>
      <select
        id={id}
        className="min-h-12 rounded-md border border-input bg-card px-3 text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        value={value ?? ''}
        onChange={(event) => {
          onChange(event.target.value === '' ? null : event.target.value);
        }}
      >
        <option value="">{t('console.campus.all')}</option>
        {sorted.map((campus) => (
          <option key={campus.id} value={campus.id}>
            {campus.active
              ? campus.shortName
              : t('console.campus.closed', { name: campus.shortName })}
          </option>
        ))}
      </select>
    </div>
  );
}
