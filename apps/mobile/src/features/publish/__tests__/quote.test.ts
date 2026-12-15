// M16's publish quote (05 M18 Reads, on M16 since S0-100; 03 §4.3): once the campus, the direction and the
// point are known, and again when the departure changes, the hook asks `trip-quote` (mode publish) after 500 ms
// of quiet, under a 10 s limit. An older answer never replaces a newer request's; a request left behind is
// aborted. `fresh()` hands Publish a quote that has not expired, asking again when it has.
import { act, renderHook } from '@testing-library/react-native';
import {
  usePublishQuote,
  type PublishQuote,
  type PublishQuoter,
  type PublishQuoteRequest,
} from '../quote';

const mockQuoter = () => jest.fn<ReturnType<PublishQuoter>, Parameters<PublishQuoter>>();

const NOW = new Date('2026-12-14T06:00:00Z');
const quote = (id: string, expiresAt = '2026-12-14T06:10:00Z'): PublishQuote => ({
  quoteId: id,
  durationS: 1320,
  expiresAt,
  route: null,
});
const request: PublishQuoteRequest = {
  campusId: 'cst',
  direction: 'to_campus',
  point: { lat: 33.98123, lng: 35.61765 },
  departureAt: null,
};

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('usePublishQuote', () => {
  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
  });
  afterEach(() => jest.useRealTimers());

  it('asks nothing until the campus, the direction and the point are known', async () => {
    const quoter = mockQuoter();
    await renderHook(() => usePublishQuote(quoter, null));
    await act(() => jest.advanceTimersByTimeAsync(1000));
    expect(quoter).not.toHaveBeenCalled();
  });

  it('asks once after 500 ms of quiet and holds the answer', async () => {
    const quoter = mockQuoter().mockResolvedValue({ data: quote('q1'), error: null });
    const { result } = await renderHook(() => usePublishQuote(quoter, request));
    await act(() => jest.advanceTimersByTimeAsync(499));
    expect(quoter).not.toHaveBeenCalled();
    await act(() => jest.advanceTimersByTimeAsync(1));
    expect(quoter).toHaveBeenCalledTimes(1);
    expect(quoter.mock.calls[0]?.[0]).toEqual(request);
    expect(result.current.state).toEqual({ status: 'ready', quote: quote('q1') });
  });

  it("never shows an older request's answer over a newer one, and aborts the older", async () => {
    const first = deferred<{ data: PublishQuote; error: null }>();
    const quoter = mockQuoter()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ data: quote('q2'), error: null });
    const { result, rerender } = await renderHook(
      (props: PublishQuoteRequest) => usePublishQuote(quoter, props),
      { initialProps: request },
    );
    await act(() => jest.advanceTimersByTimeAsync(500));
    const firstSignal = quoter.mock.calls[0]?.[1];
    const later = { ...request, departureAt: new Date('2026-12-15T05:25:00Z') };
    await rerender(later);
    await act(() => jest.advanceTimersByTimeAsync(500));
    expect(firstSignal?.aborted).toBe(true);
    await act(() => {
      first.resolve({ data: quote('q1'), error: null });
    });
    expect(result.current.state).toEqual({ status: 'ready', quote: quote('q2') });
  });

  it('holds the error of a refused quote', async () => {
    const error = {
      code: 'pin_out_of_area' as const,
      params: { rule: 'too_far' },
      hint: null,
    };
    const quoter = mockQuoter().mockResolvedValue({ data: null, error });
    const { result } = await renderHook(() => usePublishQuote(quoter, request));
    await act(() => jest.advanceTimersByTimeAsync(500));
    expect(result.current.state).toEqual({ status: 'error', error });
  });

  it('gives up after 10 s as timeout', async () => {
    const quoter = mockQuoter().mockImplementation(
      (_request, signal) =>
        new Promise((resolve) => {
          signal.addEventListener('abort', () =>
            resolve({
              data: null,
              error: { code: 'timeout', params: {}, hint: null, status: 0 },
            }),
          );
        }),
    );
    const { result } = await renderHook(() => usePublishQuote(quoter, request));
    await act(() => jest.advanceTimersByTimeAsync(500 + 10_000));
    expect(result.current.state).toMatchObject({ status: 'error', error: { code: 'timeout' } });
  });

  it('hands Publish the quote it holds while it is valid, and asks again once it has expired', async () => {
    const quoter = mockQuoter()
      .mockResolvedValueOnce({ data: quote('q1', '2026-12-14T06:01:00Z'), error: null })
      .mockResolvedValueOnce({ data: quote('q2'), error: null });
    const { result } = await renderHook(() => usePublishQuote(quoter, request));
    await act(() => jest.advanceTimersByTimeAsync(500));
    let fresh: PublishQuote | null = null;
    await act(async () => {
      fresh = await result.current.fresh();
    });
    expect(fresh).toEqual(quote('q1', '2026-12-14T06:01:00Z'));
    expect(quoter).toHaveBeenCalledTimes(1);
    await act(() => jest.advanceTimersByTimeAsync(60_000));
    await act(async () => {
      fresh = await result.current.fresh();
    });
    expect(fresh).toEqual(quote('q2'));
    expect(quoter).toHaveBeenCalledTimes(2);
  });
});
