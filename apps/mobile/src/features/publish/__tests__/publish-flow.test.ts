// M20's Publish, with M38 inside it (05 M20 Writes and States, S0-103; 03 §4.2; 08 §20.8): Publish takes a valid
// quote and sends publish_trip with one idempotency key for this publish, kept across its retries, so a second
// tap or a retry makes one trip. live_consent_required opens M38: Share my location records the grant of the
// text shown, then publishes again; Not now publishes nothing. driver_attestation_required sends the driver to
// M08. quote_expired asks a new quote and publishes again, once. Any other refusal is the flow's error. A
// success hands back the trip.
import { act, renderHook } from '@testing-library/react-native';
import type { PublishQuote } from '../quote';
import { usePublishFlow, type PublishFlowDeps } from '../publish-flow';

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const KEY = 'key-1';
const quote = (id: string): PublishQuote => ({
  quoteId: id,
  durationS: 1320,
  expiresAt: '2026-12-14T06:10:00Z',
  route: null,
});
const published = {
  data: { seriesId: null, tripIds: [TRIP], firstDepartureAt: '2026-12-15T05:25:00Z' },
  error: null,
};
const refused = (code: string, params: Record<string, unknown> = {}) => ({
  data: null,
  error: { code, params, hint: `errors.${code}` },
});
const granted = {
  data: { purpose: 'live_location', action: 'grant', recorded: true },
  error: null,
};

function deps(overrides: Partial<PublishFlowDeps> = {}): PublishFlowDeps {
  return {
    fresh: jest.fn().mockResolvedValue(quote('q1')),
    publish: jest.fn().mockResolvedValue(published),
    grant: jest.fn().mockResolvedValue(granted),
    newKey: jest.fn().mockReturnValue(KEY),
    ...overrides,
  };
}

async function start(d: PublishFlowDeps) {
  const hook = await renderHook(() => usePublishFlow(d));
  await act(() => hook.result.current.publish());
  return hook;
}

describe('usePublishFlow', () => {
  it('publishes with a fresh quote and one key, and hands back the trip', async () => {
    const d = deps();
    const { result } = await start(d);
    expect(d.publish).toHaveBeenCalledWith('q1', KEY, expect.any(AbortSignal));
    expect(result.current.state).toEqual({ step: 'published', tripId: TRIP });
  });

  it('opens the consent on live_consent_required, and publishes again after the grant, with the same key', async () => {
    const d = deps({
      publish: jest
        .fn()
        .mockResolvedValueOnce(refused('live_consent_required', { purpose: 'live_location' }))
        .mockResolvedValueOnce(published),
    });
    const { result } = await start(d);
    expect(result.current.state).toEqual({ step: 'consent' });
    await act(() => result.current.accept('live_location@v2'));
    expect(d.grant).toHaveBeenCalledWith('live_location@v2', expect.any(AbortSignal));
    expect(d.publish).toHaveBeenCalledTimes(2);
    expect(jest.mocked(d.publish).mock.calls[1]?.[1]).toBe(KEY);
    expect(d.newKey).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual({ step: 'published', tripId: TRIP });
  });

  it('publishes nothing and records nothing after Not now', async () => {
    const d = deps({ publish: jest.fn().mockResolvedValue(refused('live_consent_required')) });
    const { result } = await start(d);
    await act(() => {
      result.current.notNow();
    });
    expect(result.current.state).toEqual({ step: 'idle' });
    expect(d.grant).not.toHaveBeenCalled();
    expect(d.publish).toHaveBeenCalledTimes(1);
  });

  it('keeps the consent open with the error when the grant is refused', async () => {
    const d = deps({
      publish: jest.fn().mockResolvedValue(refused('live_consent_required')),
      grant: jest.fn().mockResolvedValue(refused('invalid_input', { rule: 'stale_version' })),
    });
    const { result } = await start(d);
    await act(() => result.current.accept('live_location@v1'));
    expect(result.current.state).toEqual({
      step: 'consent',
      error: { code: 'invalid_input', params: { rule: 'stale_version' } },
    });
    expect(d.publish).toHaveBeenCalledTimes(1);
  });

  it('sends the driver to M08 on driver_attestation_required', async () => {
    const d = deps({
      publish: jest.fn().mockResolvedValue(refused('driver_attestation_required')),
    });
    const { result } = await start(d);
    expect(result.current.state).toEqual({ step: 'attestation' });
  });

  it('asks a new quote on quote_expired and publishes again once', async () => {
    const fresh = jest.fn().mockResolvedValueOnce(quote('q1')).mockResolvedValueOnce(quote('q2'));
    const d = deps({
      fresh,
      publish: jest
        .fn()
        .mockResolvedValueOnce(refused('quote_expired'))
        .mockResolvedValueOnce(refused('quote_expired')),
    });
    const { result } = await start(d);
    expect(fresh).toHaveBeenNthCalledWith(2, { force: true });
    expect(jest.mocked(d.publish).mock.calls.map((call) => call[0])).toEqual(['q1', 'q2']);
    expect(result.current.state).toEqual({
      step: 'failed',
      error: { code: 'quote_expired', params: {} },
    });
  });

  it('fails with the quote error when no quote can be had, and sends nothing', async () => {
    const d = deps({ fresh: jest.fn().mockResolvedValue(null) });
    const { result } = await start(d);
    expect(d.publish).not.toHaveBeenCalled();
    expect(result.current.state).toEqual({
      step: 'failed',
      error: { code: 'unknown', params: {} },
    });
  });

  it('holds any other refusal as its error, and a second Publish while one runs does nothing', async () => {
    let answer: (value: Awaited<ReturnType<PublishFlowDeps['publish']>>) => void = () => undefined;
    const d = deps({
      publish: jest.fn(
        () =>
          new Promise<Awaited<ReturnType<PublishFlowDeps['publish']>>>((resolve) => {
            answer = resolve;
          }),
      ),
    });
    const { result } = await renderHook(() => usePublishFlow(d));
    let first: Promise<void> = Promise.resolve();
    await act(() => {
      first = result.current.publish();
    });
    expect(result.current.state).toEqual({ step: 'publishing' });
    await act(() => result.current.publish());
    await act(async () => {
      answer(refused('booking_conflict') as Awaited<ReturnType<PublishFlowDeps['publish']>>);
      await first;
    });
    expect(d.publish).toHaveBeenCalledTimes(1);
    expect(result.current.state).toEqual({
      step: 'failed',
      error: { code: 'booking_conflict', params: {} },
    });
  });
});
