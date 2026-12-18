// Shared by the reports pages' tests only: a fake console client that answers each RPC from a table, and the
// providers a page needs (router, query client, i18n, the client). Never imported by a page.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { I18nextProvider } from 'react-i18next';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { ConsoleClientProvider } from '../../api/client-context';
import type { ConsoleClient } from '../../api/client';
import { consoleI18n } from '../../i18n';

export interface Answer {
  data: unknown;
  error: unknown;
  status: number;
}

export interface Call {
  name: string;
  args: unknown;
}

export const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
export const refused = (code: string, status: number): Answer => ({
  data: null,
  error: { code: `PT${String(status)}`, message: code, details: null, hint: `errors.${code}` },
  status,
});

export function fakeClient(answer: (call: Call) => Answer) {
  const calls: Call[] = [];
  const client = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: () => {
        const call = { name, args };
        calls.push(call);
        return Promise.resolve(answer(call));
      },
    }),
  } as unknown as ConsoleClient;
  return { client, calls };
}

export function renderPage(
  client: ConsoleClient,
  routes: RouteObject[],
  path: string,
  // A test that needs to change what the cache holds passes its own.
  queries = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
): ReturnType<typeof createMemoryRouter> {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={queries}>
      <I18nextProvider i18n={consoleI18n}>
        <ConsoleClientProvider client={client}>
          <RouterProvider router={router} />
        </ConsoleClientProvider>
      </I18nextProvider>
    </QueryClientProvider>,
  );
  return router;
}
