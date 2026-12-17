// CampusFilter (design 06 §8.2, AC-19): a select of the campuses by short name in `sort` order, closed ones
// marked, "All campuses" (null) by default; the choice stays in component state, never in the URL (R-5).
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consoleI18n } from '../i18n';
import { CampusFilter, type CampusOption } from './CampusFilter';

const t = consoleI18n.t.bind(consoleI18n);
// Fictitious campus rows, out of order on purpose.
const CAMPUSES: CampusOption[] = [
  { id: 'c-3', shortName: 'CSS', active: true, sort: 30 },
  { id: 'c-1', shortName: 'CST', active: true, sort: 10 },
  { id: 'c-2', shortName: 'CSH', active: false, sort: 20 },
];

function Harness({ onChange }: { onChange?: (value: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <I18nextProvider i18n={consoleI18n}>
      <CampusFilter
        campuses={CAMPUSES}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange?.(next);
        }}
      />
    </I18nextProvider>
  );
}

afterEach(cleanup);

describe('CampusFilter', () => {
  it('is a labelled select, "All campuses" first and chosen by default', () => {
    render(<Harness />);
    const select = screen.getByRole('combobox', { name: t('console.campus.label') });
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options[0]).toBe(t('console.campus.all'));
    expect((select as HTMLSelectElement).value).toBe('');
  });

  it('lists the campuses in sort order and marks a closed one', () => {
    render(<Harness />);
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual([
      t('console.campus.all'),
      'CST',
      t('console.campus.closed', { name: 'CSH' }),
      'CSS',
    ]);
  });

  it('hands back the campus id, and null for All campuses, without touching the URL (R-5)', () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const before = window.location.href;
    const select = screen.getByRole('combobox', { name: t('console.campus.label') });
    fireEvent.change(select, { target: { value: 'c-3' } });
    expect(onChange).toHaveBeenLastCalledWith('c-3');
    fireEvent.change(select, { target: { value: '' } });
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(window.location.href).toBe(before);
  });

  it('is at least 48 px tall and uses logical classes only (07, R-2)', () => {
    render(<Harness />);
    const select = screen.getByRole('combobox', { name: t('console.campus.label') });
    expect(select.className).toContain('min-h-12');
    expect(select.className).not.toMatch(/(?:^|\s)(?:pl|pr|ml|mr|left|right)-/);
  });
});
