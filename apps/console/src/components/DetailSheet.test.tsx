// DetailSheet (design 06 §8.2): a right-hand sheet for a row's details that closes with Esc, and focus goes
// back to the row that opened it.
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it } from 'vitest';
import { consoleI18n } from '../i18n';
import { DetailSheet } from './DetailSheet';

afterEach(cleanup);

const ROW = 'Row 1';
const TITLE = 'Audit row';
const BODY = 'Full reason';

function Harness() {
  const [open, setOpen] = useState(false);
  return (
    <I18nextProvider i18n={consoleI18n}>
      <button type="button" onClick={() => setOpen(true)}>
        {ROW}
      </button>
      <DetailSheet open={open} onOpenChange={setOpen} title={TITLE}>
        <p>{BODY}</p>
      </DetailSheet>
    </I18nextProvider>
  );
}

describe('DetailSheet', () => {
  it('has no description that repeats the title', () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole('button', { name: ROW }));
    expect(screen.getByRole('dialog').getAttribute('aria-describedby')).toBeNull();
  });

  it('opens as a labelled dialog with its content and a Close button', () => {
    render(<Harness />);
    const row = screen.getByRole('button', { name: ROW });
    row.focus();
    fireEvent.click(row);
    expect(screen.getByRole('dialog', { name: TITLE })).toBeTruthy();
    expect(screen.getByText(BODY)).toBeTruthy();
    expect(screen.getByRole('button', { name: consoleI18n.t('console.sheet.close') })).toBeTruthy();
  });

  it('closes with Esc and gives focus back to the row', async () => {
    render(<Harness />);
    const row = screen.getByRole('button', { name: ROW });
    row.focus();
    fireEvent.click(row);
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    // Radix moves focus on unmount in a zero-delay timer.
    await waitFor(() => {
      expect(document.activeElement).toBe(row);
    });
  });
});
