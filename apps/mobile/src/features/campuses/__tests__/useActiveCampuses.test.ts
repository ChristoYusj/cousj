// The active campuses for M16's campus picker (and M22's, B30), read once per mount through
// @cousj/api-client's listCampuses under 05 §4.4's 10 s, as useFaculties reads its list (B26). A read left
// behind when the screen goes is aborted and its answer dropped; retry() reads again and keeps the error,
// retrying, until the new answer comes (07 ErrorState). listCampuses is a fake; the campus is a fixture.
import type { Campus } from '@cousj/api-client';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { CAMPUSES_READ_TIMEOUT_MS, useActiveCampuses } from '../useActiveCampuses';

type Answer =
  | { data: readonly Campus[]; error: null }
  | { data: null; error: { code: string; params: object } };

const calls: {
  signal: AbortSignal;
  answer: (value: Answer) => void;
  fail: (reason: unknown) => void;
}[] = [];

jest.mock('../../../lib/supabase', () => ({ getSupabase: () => ({}) }));
jest.mock('@cousj/api-client', () => ({
  listCampuses: (_client: unknown, signal: AbortSignal) =>
    new Promise<Answer>((resolve, reject) => {
      calls.push({ signal, answer: resolve, fail: reject });
    }),
}));

const CST: Campus = {
  id: '0b5a3c1e-7d2f-4e8a-9c6b-1f2e3d4c5b6a',
  code: 'CST',
  name: 'Campus des sciences et technologies',
  short_name: 'CST Mar Roukoz',
  aliases: ['Mar Roukoz'],
  address: 'Mkalles, Mar Roukoz',
  sort: 1,
};

beforeEach(() => {
  calls.length = 0;
});

describe('useActiveCampuses', () => {
  it('reads the active campuses once and gives them in the server order', async () => {
    const { result } = await renderHook(() => useActiveCampuses());
    expect(result.current.query).toEqual({ status: 'loading' });
    await act(() => {
      calls[0]?.answer({ data: [CST], error: null });
    });
    expect(result.current.query).toEqual({ status: 'ready', campuses: [CST] });
    expect(calls).toHaveLength(1);
  });

  it('shows an error, and retry keeps it, retrying, until the new answer comes', async () => {
    const { result } = await renderHook(() => useActiveCampuses());
    await act(() => {
      calls[0]?.answer({ data: null, error: { code: 'unknown', params: {} } });
    });
    expect(result.current.query).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
      retrying: false,
    });
    await act(() => {
      result.current.retry();
    });
    expect(result.current.query).toMatchObject({ status: 'error', retrying: true });
    await waitFor(() => expect(calls).toHaveLength(2));
    await act(() => {
      calls[1]?.answer({ data: [CST], error: null });
    });
    expect(result.current.query).toEqual({ status: 'ready', campuses: [CST] });
  });

  it('turns a read that threw into an unknown error', async () => {
    const { result } = await renderHook(() => useActiveCampuses());
    await act(() => {
      calls[0]?.fail(new Error('client threw'));
    });
    expect(result.current.query).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
      retrying: false,
    });
  });

  it('aborts the read after 10 s, and when the screen goes', async () => {
    jest.useFakeTimers();
    try {
      const first = await renderHook(() => useActiveCampuses());
      await act(() => {
        jest.advanceTimersByTime(CAMPUSES_READ_TIMEOUT_MS);
      });
      expect(calls[0]?.signal.aborted).toBe(true);
      await first.unmount();
      const second = await renderHook(() => useActiveCampuses());
      expect(calls[1]?.signal.aborted).toBe(false);
      await second.unmount();
      expect(calls[1]?.signal.aborted).toBe(true);
    } finally {
      jest.useRealTimers();
    }
  });
});
