// Toaster (design 06 §8.2): @radix-ui/react-toast, role="status", gone after 6 s; only for news that needs no
// action.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { consoleI18n } from '../i18n';
import { Toaster, useToast } from './Toaster';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const GO = 'Go';
const MESSAGE = 'Report dismissed';

function Trigger() {
  const toast = useToast();
  return (
    <button type="button" onClick={() => toast(MESSAGE)}>
      {GO}
    </button>
  );
}

describe('Toaster', () => {
  it('shows a status message that leaves after 6 seconds', () => {
    render(
      <I18nextProvider i18n={consoleI18n}>
        <Toaster>
          <Trigger />
        </Toaster>
      </I18nextProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Go' }));
    // Radix announces the toast in its role="status" live region a frame later.
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(screen.getByRole('status').textContent).toContain('Report dismissed');
    act(() => {
      vi.advanceTimersByTime(5_800);
    });
    expect(screen.queryByText('Report dismissed')).not.toBeNull();
    act(() => {
      vi.advanceTimersByTime(400);
    });
    expect(screen.queryByText('Report dismissed')).toBeNull();
  });

  it('refuses useToast outside the Toaster', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Trigger />)).toThrow(/Toaster/);
  });
});
