// The console's client for the pages (design 06 §3.1): one ConsoleClient, handed down by a provider so a page
// never builds its own. Outside the provider the hook throws, so a page that forgot it fails in its test.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConsoleClient } from './client';
import { ConsoleClientProvider, useConsoleClient } from './client-context';

afterEach(cleanup);

function Probe() {
  const client = useConsoleClient();
  return <p>{(client as unknown as { name: string }).name}</p>;
}

describe('ConsoleClientProvider', () => {
  it('gives the same client to a page below it', () => {
    const client = { name: 'the console client' } as unknown as ConsoleClient;
    render(
      <ConsoleClientProvider client={client}>
        <Probe />
      </ConsoleClientProvider>,
    );
    expect(screen.getByText('the console client')).toBeTruthy();
  });

  it('throws outside the provider', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/ConsoleClientProvider/);
    error.mockRestore();
  });
});
