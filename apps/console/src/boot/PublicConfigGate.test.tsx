// The start-up read of get_public_config() (design 06 §7.2, AC-5; 01 class C4): before sign-in the console
// loads the runtime public config; a failed, malformed or slow answer shows the full-page "Service
// unavailable" with Retry and no detail (06 §4.6). Queried by role and name (09 §4.10).
import type { PublicConfig } from '@cousj/api-client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consoleI18n } from '../i18n';
import { PUBLIC_CONFIG_TIMEOUT_MS, PublicConfigGate, usePublicConfig } from './PublicConfigGate';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const t = consoleI18n.t.bind(consoleI18n);
const CONFIG: PublicConfig = {
  provider: 'keycloak',
  minVersion: { android: '1.0.0', ios: '1.0.0' },
  maintenance: false,
  supportEmail: null,
};

const PREFIX = 'provider: ';

function Provider() {
  return <p>{PREFIX + usePublicConfig().provider}</p>;
}

function renderGate(load: (signal: AbortSignal) => Promise<PublicConfig | null>) {
  const client = new QueryClient();
  render(
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={consoleI18n}>
        <PublicConfigGate load={load}>
          <Provider />
        </PublicConfigGate>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe('PublicConfigGate', () => {
  it('hands the loaded config to the console', async () => {
    renderGate(() => Promise.resolve(CONFIG));
    expect(await screen.findByText('provider: keycloak')).toBeTruthy();
  });

  it('shows Service unavailable with no detail when the answer is malformed, then retries', async () => {
    const load = vi
      .fn<(signal: AbortSignal) => Promise<PublicConfig | null>>()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(CONFIG);
    renderGate(load);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(t('console.boot.unavailable.title'));
    fireEvent.click(screen.getByRole('button', { name: t('console.boot.retry') }));
    expect(await screen.findByText('provider: keycloak')).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('shows Service unavailable when the call rejects', async () => {
    renderGate(() => Promise.reject(new Error('fetch failed: secret detail')));
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).not.toContain('secret detail');
  });

  it('names the page while loading and when unavailable (axe document-title; console-e2e)', async () => {
    let fail: (error: Error) => void = () => {};
    renderGate(
      () =>
        new Promise((_resolve, reject) => {
          fail = reject;
        }),
    );
    await screen.findByRole('status');
    expect(document.title).toBe(t('console.shell.productName'));
    document.title = '';
    act(() => {
      fail(new Error('down'));
    });
    await screen.findByRole('alert');
    expect(document.title).toBe(t('console.shell.productName'));
  });

  it('gives up after the time limit and aborts the call', async () => {
    vi.useFakeTimers();
    let seen: AbortSignal | undefined;
    renderGate(
      (signal) =>
        new Promise((_resolve, reject) => {
          seen = signal;
          signal.addEventListener('abort', () => reject(new Error('aborted')));
        }),
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(PUBLIC_CONFIG_TIMEOUT_MS + 1);
    });
    expect(seen?.aborted).toBe(true);
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('refuses usePublicConfig outside the gate', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Provider />)).toThrow(/PublicConfigGate/);
  });
});
