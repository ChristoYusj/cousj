// DataTable (design 06 §8.2): keyset pagination (cursor, limit 25 or 50), a loading skeleton, an empty state,
// an error state with Retry, and no client-side sort of a server page. Queried by role and name (09 §4.10).
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { consoleI18n } from '../i18n';
import { DataTable, type DataTablePage, type PageRequest } from './DataTable';

const t = consoleI18n.t.bind(consoleI18n);
const CAPTION = 'Open reports';
const EMPTY = 'No open report';

interface Row {
  id: string;
  label: string;
}

const COLUMNS = [
  { id: 'label', header: 'Label', cell: (row: Row) => row.label },
  { id: 'id', header: 'Id', cell: (row: Row) => row.id },
];

function rows(from: number, count: number): Row[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `r-${String(from + index)}`,
    label: `Report ${String(from + index)}`,
  }));
}

type Fetch = (request: PageRequest) => Promise<DataTablePage<Row>>;

function table(fetchPage: Fetch, queryKey: unknown[] = ['reports']) {
  return (
    <DataTable
      caption={CAPTION}
      queryKey={queryKey}
      columns={COLUMNS}
      rowKey={(row) => row.id}
      fetchPage={fetchPage}
      emptyText={EMPTY}
    />
  );
}

function renderTable(fetchPage: Fetch) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = (node: ReactNode) => (
    <QueryClientProvider client={client}>
      <I18nextProvider i18n={consoleI18n}>{node}</I18nextProvider>
    </QueryClientProvider>
  );
  const view = render(wrap(table(fetchPage)));
  return {
    rerenderWithKey: (queryKey: unknown[]) => {
      view.rerender(wrap(table(fetchPage, queryKey)));
    },
  };
}

const bodyRows = () =>
  within(screen.getByRole('table', { name: CAPTION }))
    .getAllByRole('row')
    .slice(1);

afterEach(cleanup);

describe('DataTable', () => {
  it('shows a busy skeleton while the first page loads', () => {
    renderTable(() => new Promise(() => {}));
    const table = screen.getByRole('table', { name: CAPTION });
    expect(table.getAttribute('aria-busy')).toBe('true');
    expect(screen.getByRole('status').textContent).toBe(t('console.table.loading'));
  });

  it('asks for the first page with no cursor and 25 rows, and shows the rows in the server order', async () => {
    const fetchPage = vi
      .fn<Fetch>()
      .mockResolvedValue({ rows: rows(1, 3).reverse(), nextCursor: null });
    renderTable(fetchPage);
    await screen.findByText('Report 3');
    expect(fetchPage).toHaveBeenCalledWith(expect.objectContaining({ cursor: null, limit: 25 }));
    expect(bodyRows().map((row) => row.textContent)).toEqual([
      'Report 3r-3',
      'Report 2r-2',
      'Report 1r-1',
    ]);
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
      'Label',
      'Id',
    ]);
    // No client-side sort: the headers are plain text, not buttons.
    expect(
      within(screen.getAllByRole('columnheader')[0] as HTMLElement).queryByRole('button'),
    ).toBeNull();
  });

  it('pages forward with the server cursor and back to the page before', async () => {
    const fetchPage = vi.fn<Fetch>(({ cursor }) =>
      Promise.resolve(
        cursor === null
          ? { rows: rows(1, 2), nextCursor: 'k-2' }
          : { rows: rows(3, 1), nextCursor: null },
      ),
    );
    renderTable(fetchPage);
    await screen.findByText('Report 1');
    const previous = screen.getByRole('button', { name: t('console.table.previous') });
    const next = screen.getByRole('button', { name: t('console.table.next') });
    expect((previous as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(next);
    await screen.findByText('Report 3');
    expect(fetchPage).toHaveBeenLastCalledWith(
      expect.objectContaining({ cursor: 'k-2', limit: 25 }),
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: t('console.table.next') }).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: t('console.table.previous') }));
    await screen.findByText('Report 1');
  });

  it('switches to 50 rows a page and starts again from the first page', async () => {
    const fetchPage = vi.fn<Fetch>().mockResolvedValue({ rows: rows(1, 1), nextCursor: 'k-1' });
    renderTable(fetchPage);
    await screen.findByText('Report 1');
    fireEvent.click(screen.getByRole('button', { name: t('console.table.next') }));
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: 'k-1' }));
    });
    const size = screen.getByRole('combobox', { name: t('console.table.pageSize') });
    expect(Array.from((size as HTMLSelectElement).options).map((option) => option.value)).toEqual([
      '25',
      '50',
    ]);
    fireEvent.change(size, { target: { value: '50' } });
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: null, limit: 50 }),
      );
    });
  });

  it('starts again from the first page when the list changes (a new filter; review round 1)', async () => {
    const fetchPage = vi.fn<Fetch>().mockResolvedValue({ rows: rows(1, 1), nextCursor: 'k-1' });
    const view = renderTable(fetchPage);
    await screen.findByText('Report 1');
    fireEvent.click(screen.getByRole('button', { name: t('console.table.next') }));
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: 'k-1' }));
    });
    view.rerenderWithKey(['reports', { campus: 'c-2' }]);
    await waitFor(() => {
      expect(fetchPage).toHaveBeenLastCalledWith(
        expect.objectContaining({ cursor: null, limit: 25 }),
      );
    });
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: t('console.table.previous') }).disabled,
    ).toBe(true);
  });

  it('keeps one live status region, mounted before the list loads (review round 1)', async () => {
    let resolve: (page: DataTablePage<Row>) => void = () => {};
    renderTable(
      () =>
        new Promise((done) => {
          resolve = done;
        }),
    );
    const status = screen.getByRole('status');
    expect(status.textContent).toBe(t('console.table.loading'));
    resolve({ rows: rows(1, 1), nextCursor: null });
    await screen.findByText('Report 1');
    expect(screen.getByRole('status')).toBe(status);
    expect(status.textContent).toBe('');
  });

  it('says so when the page is empty', async () => {
    renderTable(() => Promise.resolve({ rows: [], nextCursor: null }));
    expect(await screen.findByText(EMPTY)).toBeTruthy();
  });

  it('shows an error with Retry, and Retry asks again', async () => {
    const fetchPage = vi
      .fn<Fetch>()
      .mockRejectedValueOnce(new Error('network: secret detail'))
      .mockResolvedValueOnce({ rows: rows(1, 1), nextCursor: null });
    renderTable(fetchPage);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain(t('console.table.error'));
    expect(alert.textContent).not.toContain('secret detail');
    fireEvent.click(within(alert).getByRole('button', { name: t('console.table.retry') }));
    expect(await screen.findByText('Report 1')).toBeTruthy();
    expect(fetchPage).toHaveBeenCalledTimes(2);
  });

  it('hands the request an abort signal', async () => {
    const fetchPage = vi.fn<Fetch>().mockResolvedValue({ rows: [], nextCursor: null });
    renderTable(fetchPage);
    await screen.findByText(EMPTY);
    expect(fetchPage.mock.calls[0]?.[0].signal).toBeInstanceOf(AbortSignal);
  });

  it('scrolls inside its own container, never the page (06 §8.1)', async () => {
    renderTable(() => Promise.resolve({ rows: rows(1, 1), nextCursor: null }));
    await screen.findByText('Report 1');
    const table = screen.getByRole('table', { name: CAPTION });
    expect(table.parentElement?.className).toContain('overflow-x-auto');
  });
});
