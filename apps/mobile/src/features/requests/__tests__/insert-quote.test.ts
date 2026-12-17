// The driver's insert quote for M29 (B33; B15 part 5b's trip-quote mode insert): the hook asks once for the
// request it is given, under the 10 s limit, and drops what an old or unmounted ask answers; requote() asks
// again (S-STALE); quotedDetail() writes the quote's numbers into the screen's request (whole minutes, the
// late minutes rounded up so a stop late by seconds is never "0 min"). The quoter is a fake: no server call.
import type { InsertQuote, RpcResult } from '@cousj/api-client';
import { act, renderHook } from '@testing-library/react-native';
import {
  INSERT_QUOTE_LIMIT_MS,
  quotedDetail,
  useInsertQuote,
  type InsertQuoter,
} from '../insert-quote';
import type { RequestToQuote } from '../types';

const QUOTE: InsertQuote = {
  quoteId: 'q-1',
  expiresAt: '2026-10-12T04:20:00Z',
  routeVersion: 2,
  detourS: 170,
  detourM: 1200,
  newStopEtaAt: '2026-10-12T04:31:00Z',
  campusEtaAt: '2026-10-12T04:58:00Z',
  breaksPromise: true,
  lateByS: 121,
  estimated: false,
  route: '_p~iF~ps|U',
  stops: [],
};

/** The i-th entry, which the test has made sure exists. */
function nth<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new Error(`no entry ${String(i)}`);
  return item;
}

const ok = (quote: InsertQuote): RpcResult<InsertQuote> => ({ data: quote, error: null });

/** A quoter whose answers the test hands out, one per ask. */
function deferred() {
  const asks: {
    requestId: string;
    signal: AbortSignal;
    answer(r: RpcResult<InsertQuote>): void;
  }[] = [];
  const quoter: InsertQuoter = (requestId, signal) =>
    new Promise((resolve) => asks.push({ requestId, signal, answer: resolve }));
  return { quoter, asks };
}

describe('useInsertQuote', () => {
  afterEach(() => jest.useRealTimers());

  it('asks once for the request, then holds the quote', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => useInsertQuote(quoter, 'req-1'));
    expect(result.current.state).toEqual({ status: 'loading' });
    expect(asks.map((a) => a.requestId)).toEqual(['req-1']);
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    expect(result.current.state).toEqual({ status: 'ready', quote: QUOTE });
  });

  it('shows a refusal as its error, and retry() asks again', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => useInsertQuote(quoter, 'req-1'));
    await act(() => {
      nth(asks, 0).answer({
        data: null,
        error: { code: 'seat_unavailable', params: {}, hint: 'errors.seat_unavailable' },
      });
    });
    expect(result.current.state).toEqual({
      status: 'error',
      error: { code: 'seat_unavailable', params: {} },
    });
    await act(() => {
      result.current.retry();
    });
    expect(result.current.state).toEqual({ status: 'loading' });
    expect(asks).toHaveLength(2);
    await act(() => {
      nth(asks, 1).answer(ok(QUOTE));
    });
    expect(result.current.state).toEqual({ status: 'ready', quote: QUOTE });
  });

  it('turns a quoter that throws into unknown', async () => {
    const quoter: InsertQuoter = () => Promise.reject(new Error('boom'));
    const { result } = await renderHook(() => useInsertQuote(quoter, 'req-1'));
    await act(async () => {
      await Promise.resolve();
    });
    expect(result.current.state).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
    });
  });

  it('aborts the ask at 10 s', async () => {
    jest.useFakeTimers();
    const { quoter, asks } = deferred();
    await renderHook(() => useInsertQuote(quoter, 'req-1'));
    expect(nth(asks, 0).signal.aborted).toBe(false);
    await act(() => {
      jest.advanceTimersByTime(INSERT_QUOTE_LIMIT_MS);
    });
    expect(nth(asks, 0).signal.aborted).toBe(true);
  });

  it('requote() replaces the held quote; the old ask answering late is dropped', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => useInsertQuote(quoter, 'req-1'));
    await act(() => {
      result.current.requote();
    });
    expect(asks).toHaveLength(2);
    expect(nth(asks, 0).signal.aborted).toBe(true);
    const fresh = { ...QUOTE, quoteId: 'q-2', routeVersion: 3 };
    await act(() => {
      nth(asks, 1).answer(ok(fresh));
    });
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    expect(result.current.state).toEqual({ status: 'ready', quote: fresh });
  });

  it('asks again for another request, never showing the first one’s quote', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await renderHook(
      ({ id }: { id: string }) => useInsertQuote(quoter, id),
      {
        initialProps: { id: 'req-1' },
      },
    );
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    await rerender({ id: 'req-2' });
    expect(result.current.state).toEqual({ status: 'loading' });
    expect(asks.map((a) => a.requestId)).toEqual(['req-1', 'req-2']);
  });

  it('aborts on unmount and drops the answer', async () => {
    const { quoter, asks } = deferred();
    const { unmount } = await renderHook(() => useInsertQuote(quoter, 'req-1'));
    await unmount();
    expect(nth(asks, 0).signal.aborted).toBe(true);
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
  });
});

describe('quotedDetail', () => {
  const base: RequestToQuote = {
    kind: 'request',
    id: 'req-1',
    otherMember: { name: 'Nour Saliba', verified: false },
    trip: {
      departureAt: '2026-10-12T04:20:00Z',
      campusCode: 'CST',
      campus: 'CST Mar Roukoz',
      direction: 'to_campus',
    },
    stopLabel: 'Jal el Dib, near the school',
    promiseAt: '2026-10-12T04:55:00Z',
  };

  it('writes the detour in whole minutes and the late minutes rounded up', () => {
    expect(quotedDetail(base, QUOTE)).toEqual({
      ...base,
      extraMinutes: 3,
      campusEtaAt: QUOTE.campusEtaAt,
      lateMinutes: 3,
    });
  });

  it('rounds 30 s up and keeps a stop within the promise free of a late line', () => {
    const inTime = { ...QUOTE, detourS: 90, breaksPromise: false, lateByS: 0 };
    const detail = quotedDetail(base, inTime);
    expect(detail).toMatchObject({ extraMinutes: 2 });
    expect(detail).not.toHaveProperty('lateMinutes');
  });

  it('a stop late by one second is 1 min late', () => {
    expect(quotedDetail(base, { ...QUOTE, lateByS: 1 })).toMatchObject({ lateMinutes: 1 });
  });

  it('from the campus: the new stop’s time stands for the arrival the screen does not show', () => {
    const from = { ...QUOTE, campusEtaAt: null, breaksPromise: false, lateByS: null };
    const detail = quotedDetail(
      { ...base, trip: { ...base.trip, direction: 'from_campus' } },
      from,
    );
    expect(detail).toMatchObject({ campusEtaAt: QUOTE.newStopEtaAt });
    expect(detail).not.toHaveProperty('lateMinutes');
  });
});
