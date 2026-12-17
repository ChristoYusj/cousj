// M17's point check (05 M17 Reads and States; 04 §3.3.1; B27 part 2a): the hook asks trip-quote's `pin` mode for
// the point under the pin once the camera has rested for 400 ms, aborts the older ask when the point moves, drops
// what an old or unmounted ask answers, and holds a quote only for the request it was asked for. The quoter is a
// fake: no server call, and the points are the fixtures' own.
import type { PinQuote, ReadError, RpcResult } from '@cousj/api-client';
import { act, renderHook } from '@testing-library/react-native';
import {
  PIN_CHECK_DEBOUNCE_MS,
  PIN_CHECK_LIMIT_MS,
  usePinCheck,
  type PinCheckRequest,
  type PinQuoter,
} from '../pin-check';

const REQUEST: PinCheckRequest = {
  campusId: '0b5a3c1e-7d2f-4e8a-9c6b-1f2e3d4c5b6a',
  direction: 'to_campus',
  purpose: 'departure',
  point: { lat: 33.97512, lng: 35.61234 },
};
const MOVED: PinCheckRequest = { ...REQUEST, point: { lat: 33.9801, lng: 35.6102 } };

const QUOTE: PinQuote = {
  snapped: { lat: 33.97515, lng: 35.61231 },
  snapM: 12,
  label: 'Zouk Mosbeh',
  driveS: 1320,
  driveM: 14_200,
  estimated: false,
  places: [],
};

const OFF_ROAD: ReadError = { code: 'pin_off_road', params: {}, hint: 'errors.pin_off_road' };
const TIMEOUT: ReadError = { code: 'timeout', params: {}, hint: null, status: 0 };

const ok = (quote: PinQuote): RpcResult<PinQuote> => ({ data: quote, error: null });

/** The i-th entry, which the test has made sure exists. */
function nth<T>(list: readonly T[], i: number): T {
  const item = list[i];
  if (item === undefined) throw new Error(`no entry ${String(i)}`);
  return item;
}

/** A quoter whose answers the test hands out, one per ask. */
function deferred() {
  const asks: {
    request: PinCheckRequest;
    signal: AbortSignal;
    answer(r: RpcResult<PinQuote>): void;
  }[] = [];
  const quoter: PinQuoter = (request, signal) =>
    new Promise((resolve) => asks.push({ request, signal, answer: resolve }));
  return { quoter, asks };
}

describe('usePinCheck', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is checking from the first moment and asks once the camera has rested for 400 ms', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => usePinCheck(quoter, REQUEST));
    expect(PIN_CHECK_DEBOUNCE_MS).toBe(400);
    expect(result.current).toEqual({ status: 'checking' });
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS - 1));
    expect(asks).toHaveLength(0);
    await act(() => jest.advanceTimersByTime(1));
    expect(asks.map((a) => a.request)).toEqual([REQUEST]);
    expect(result.current).toEqual({ status: 'checking' });
  });

  it('holds the answer with the point it was asked for', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => usePinCheck(quoter, REQUEST));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    expect(result.current).toEqual({ status: 'ready', quote: QUOTE, point: REQUEST.point });
  });

  it('asks only for the last point when the pin keeps moving, and never for one it left', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await renderHook(
      (request: PinCheckRequest) => usePinCheck(quoter, request),
      { initialProps: REQUEST },
    );
    await act(() => jest.advanceTimersByTime(300));
    await rerender(MOVED);
    expect(result.current).toEqual({ status: 'checking' });
    await act(() => jest.advanceTimersByTime(300));
    expect(asks).toHaveLength(0);
    await act(() => jest.advanceTimersByTime(100));
    expect(asks.map((a) => a.request.point)).toEqual([MOVED.point]);
  });

  it('aborts the older ask when the point moves, and ignores its late answer', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await renderHook(
      (request: PinCheckRequest) => usePinCheck(quoter, request),
      { initialProps: REQUEST },
    );
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    expect(nth(asks, 0).signal.aborted).toBe(false);
    await rerender(MOVED);
    expect(nth(asks, 0).signal.aborted).toBe(true);
    await act(() => {
      nth(asks, 0).answer(ok(QUOTE));
    });
    expect(result.current).toEqual({ status: 'checking' });
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    await act(() => {
      nth(asks, 1).answer(ok({ ...QUOTE, label: 'Kaslik' }));
    });
    expect(result.current).toEqual({
      status: 'ready',
      quote: { ...QUOTE, label: 'Kaslik' },
      point: MOVED.point,
    });
  });

  it('shows a refusal as its error and holds it for that point only', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await renderHook(
      (request: PinCheckRequest) => usePinCheck(quoter, request),
      { initialProps: REQUEST },
    );
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    await act(() => {
      nth(asks, 0).answer({ data: null, error: OFF_ROAD });
    });
    expect(result.current).toEqual({ status: 'error', error: OFF_ROAD });
    await rerender(MOVED);
    expect(result.current).toEqual({ status: 'checking' });
  });

  it('gives up after 10 s: the ask is aborted and its answer is the quoter’s error', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => usePinCheck(quoter, REQUEST));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_LIMIT_MS));
    expect(PIN_CHECK_LIMIT_MS).toBe(10_000);
    expect(nth(asks, 0).signal.aborted).toBe(true);
    await act(() => {
      nth(asks, 0).answer({ data: null, error: TIMEOUT });
    });
    expect(result.current).toEqual({ status: 'error', error: TIMEOUT });
  });

  it('treats a quoter that throws as an unknown error', async () => {
    const quoter: PinQuoter = () => Promise.reject(new Error('boom'));
    const { result } = await renderHook(() => usePinCheck(quoter, REQUEST));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    expect(result.current).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
    });
  });

  it('asks nothing while there is no request, and aborts the ask when the screen goes', async () => {
    const { quoter, asks } = deferred();
    const idle = await renderHook(() => usePinCheck(quoter, null));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_LIMIT_MS));
    expect(asks).toHaveLength(0);
    expect(idle.result.current).toEqual({ status: 'idle' });
    const { unmount } = await renderHook(() => usePinCheck(quoter, REQUEST));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    await unmount();
    expect(nth(asks, 0).signal.aborted).toBe(true);
  });

  it('is ready with the estimate when the router gave no road point', async () => {
    const { quoter, asks } = deferred();
    const { result } = await renderHook(() => usePinCheck(quoter, REQUEST));
    await act(() => jest.advanceTimersByTime(PIN_CHECK_DEBOUNCE_MS));
    const estimate: PinQuote = { ...QUOTE, snapped: null, snapM: null, estimated: true };
    await act(() => {
      nth(asks, 0).answer(ok(estimate));
    });
    expect(result.current).toEqual({ status: 'ready', quote: estimate, point: REQUEST.point });
  });
});
