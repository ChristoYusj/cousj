// DetailSheet (design 06 §8.2): a right-hand sheet for a row's details that closes with Esc, and focus goes
// back to the row that opened it.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../i18n';
import { DetailSheet } from './DetailSheet';

afterEach(cleanup);

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <I18nextProvider i18n={consoleI18n}>
      <button type="button" onClick={() => setOpen(true)}>
        Row 1
      </button>
      <DetailSheet open={open} onOpenChange={setOpen} title="Audit row">
        <p>Full reason</p>
      </DetailSheet>
    </I18nextProvider>
  );
}

describe('DetailSheet', () => {
  it('opens as a labelled dialog with its content and a Close button', () => {
    render(<Harness />);
    const row = screen.getByRole('button', { name: 'Row 1' });
    row.focus();
    fireEvent.click(row);
    expect(screen.getByRole('dialog', { name: 'Audit row' })).toBeTruthy();
    expect(screen.getByText('Full reason')).toBeTruthy();
    expect(screen.getByRole('button', { name: consoleI18n.t('console.sheet.close') })).toBeTruthy();
  });

  it('closes with Esc and gives focus back to the row', () => {
    render(<Harness />);
    const row = screen.getByRole('button', { name: 'Row 1' });
    row.focus();
    fireEvent.click(row);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(row);
  });
});
