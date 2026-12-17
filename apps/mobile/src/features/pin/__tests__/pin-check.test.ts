// M17's point check (05 M17; B27 part 2a): asked once the camera has rested for 400 ms, the older ask aborted when
// the point moves, an old or unmounted ask's answer dropped, an answer held only for its own point. The quoter is a
// fake: no server call.
import type { PinQuote, ReadError, RpcResult } from '@cousj/api-client';
import { act, renderHook } from '@testing-library/react-native';
import {
  PIN_CHECK_DEBOUNCE_MS as WAIT,
  PIN_CHECK_LIMIT_MS as LIMIT,
  isRetryable,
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

/** A quoter whose answers the test hands out, one per ask. */
function deferred() {
  const asks: {
    request: PinCheckRequest;
    signal: AbortSignal;
    answer(r: RpcResult<PinQuote>): void;
  }[] = [];
  const quoter: PinQuoter = (request, signal) =>
    new Promise((answer) => asks.push({ request, signal, answer }));
  return { quoter, asks };
}

const mount = (quoter: PinQuoter, initialProps: PinCheckRequest | null = REQUEST) =>
  renderHook((r: PinCheckRequest | null) => usePinCheck(quoter, r), { initialProps });

describe('usePinCheck', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('is checking at once, asks after 400 ms, and holds the answer with its point', async () => {
    const { quoter, asks } = deferred();
    const { result } = await mount(quoter);
    expect(WAIT).toBe(400);
    expect(result.current).toEqual({ status: 'checking' });
    await act(() => jest.advanceTimersByTime(WAIT - 1));
    expect(asks).toHaveLength(0);
    await act(() => jest.advanceTimersByTime(1));
    expect(asks.map((a) => a.request)).toEqual([REQUEST]);
    await act(() => asks[0]?.answer(ok(QUOTE)));
    expect(result.current).toEqual({ status: 'ready', quote: QUOTE, point: REQUEST.point });
  });

  it('asks only for the last point, aborts the older ask and ignores its late answer', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await mount(quoter);
    await act(() => jest.advanceTimersByTime(WAIT));
    await rerender(MOVED);
    expect(asks[0]?.signal.aborted).toBe(true);
    await act(() => asks[0]?.answer(ok(QUOTE)));
    expect(result.current).toEqual({ status: 'checking' });
    await act(() => jest.advanceTimersByTime(WAIT));
    expect(asks.map((a) => a.request.point)).toEqual([REQUEST.point, MOVED.point]);
    await act(() => asks[1]?.answer(ok({ ...QUOTE, label: 'Kaslik' })));
    expect(result.current).toMatchObject({ status: 'ready', point: MOVED.point });
  });

  it('holds a refusal for that point only', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await mount(quoter);
    await act(() => jest.advanceTimersByTime(WAIT));
    await act(() => asks[0]?.answer({ data: null, error: OFF_ROAD }));
    expect(result.current).toEqual({ status: 'error', error: OFF_ROAD });
    await rerender(MOVED);
    expect(result.current).toEqual({ status: 'checking' });
  });

  it('aborts an ask after 10 s, and treats a quoter that throws as unknown', async () => {
    const { quoter, asks } = deferred();
    const slow = await mount(quoter);
    await act(() => jest.advanceTimersByTime(WAIT + LIMIT));
    expect(asks[0]?.signal.aborted).toBe(true);
    await act(() => asks[0]?.answer({ data: null, error: TIMEOUT }));
    expect(slow.result.current).toEqual({ status: 'error', error: TIMEOUT });
    const throwing = await mount(() => Promise.reject(new Error('boom')));
    await act(() => jest.advanceTimersByTime(WAIT));
    expect(throwing.result.current).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
    });
  });

  it('asks nothing without a request, and aborts the ask when the screen goes', async () => {
    const { quoter, asks } = deferred();
    const idle = await mount(quoter, null);
    expect(idle.result.current).toEqual({ status: 'idle' });
    const { unmount } = await mount(quoter);
    await act(() => jest.advanceTimersByTime(WAIT + LIMIT));
    await unmount();
    expect(asks).toHaveLength(1);
    expect(asks[0]?.signal.aborted).toBe(true);
  });
});

describe('a failed check, asked again', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('a new attempt number asks again for the same point, after the same 400 ms', async () => {
    const { quoter, asks } = deferred();
    const { result, rerender } = await renderHook(
      ({ attempt }: { attempt: number }) => usePinCheck(quoter, REQUEST, attempt),
      { initialProps: { attempt: 0 } },
    );
    await act(() => jest.advanceTimersByTime(WAIT));
    await act(() => asks[0]?.answer({ data: null, error: TIMEOUT }));
    expect(result.current).toEqual({ status: 'error', error: TIMEOUT });
    await rerender({ attempt: 1 });
    expect(result.current).toEqual({ status: 'checking' });
    await act(() => jest.advanceTimersByTime(WAIT));
    expect(asks.map((a) => a.request)).toEqual([REQUEST, REQUEST]);
    await act(() => asks[1]?.answer(ok(QUOTE)));
    expect(result.current).toMatchObject({ status: 'ready' });
  });

  it('only a network, timeout or unknown failure is worth asking again, never a refusal', () => {
    expect(isRetryable({ code: 'network', params: {} })).toBe(true);
    expect(isRetryable({ code: 'timeout', params: {} })).toBe(true);
    expect(isRetryable({ code: 'unknown', params: {} })).toBe(true);
    expect(isRetryable({ code: 'edge_blocked', params: {} })).toBe(true);
    expect(isRetryable({ code: 'rate_limited', params: {} })).toBe(true);
    expect(isRetryable({ code: 'pin_off_road', params: {} })).toBe(false);
    expect(isRetryable({ code: 'pin_out_of_area', params: {} })).toBe(false);
    expect(isRetryable({ code: 'invalid_input', params: {} })).toBe(false);
  });
});
