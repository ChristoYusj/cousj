// The driver's trip-day taps (05 M36; 03 §4.7): one call and one client event id per tap (kept after a failure, new
// after a success), the trip read again, too_early with its opening time, and an early Arrived waiting for a yes.
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { useTripDayActions } from '../useTripDayActions';

type Answer = { data: unknown; error: unknown; status: number };
type Call = { name: string; args: Record<string, unknown> };

const mockCalls: Call[] = [];
let mockRespond: (call: Call) => Answer;
let mockKeys = 0;

jest.mock('expo-crypto', () => ({
  randomUUID: () => {
    mockKeys += 1;
    return `0000000${String(mockKeys)}-0000-4000-8000-000000000000`;
  },
}));
type StopReason = 'expired' | 'restart_failed' | 'ended';
let mockOutcome: { kind: 'sharing' } | { kind: 'not_shared'; reason: string } = { kind: 'sharing' };
let mockBegun: Array<{ tripId: string; onStopped: (reason: StopReason) => void }> = [];
jest.mock('../../live/live-start', () => ({
  beginLiveSharing: (tripId: string, onStopped: (reason: StopReason) => void) => {
    mockBegun.push({ tripId, onStopped });
    return Promise.resolve(mockOutcome);
  },
}));
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args: Record<string, unknown>) => ({
      abortSignal: () => {
        mockCalls.push({ name, args });
        return Promise.resolve(mockRespond({ name, args }));
      },
    }),
  }),
}));

const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const BOOKING = '9f8e7d6c-5b4a-4f3e-8d2c-1b0a9f8e7d6c';
const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
const raised = (code: string, detail: object = {}): Answer => ({
  data: null,
  error: { code: 'PT409', message: code, details: JSON.stringify(detail) },
  status: 409,
});
const offline: Answer = {
  data: null,
  error: { message: 'TypeError: Network request failed' },
  status: 0,
};
const here = ok({
  booking_id: BOOKING,
  status: 'confirmed',
  at_pickup_at: '2026-12-18T07:32:00+02:00',
});
const arrival = ok({
  completed_booking_ids: [],
  disputed_booking_ids: [],
  trip_status: 'arrived',
  late_status: null,
});

const setup = async () => {
  const onChanged = jest.fn();
  const hook = await renderHook(() => useTripDayActions(TRIP, onChanged));
  return { onChanged, result: hook.result };
};

beforeEach(() => {
  mockCalls.length = 0;
  mockKeys = 0;
  mockBegun = [];
  mockOutcome = { kind: 'sharing' };
});

describe('useTripDayActions', () => {
  it('Start trip sends start_trip for the trip and reads the trip again', async () => {
    mockRespond = () =>
      ok({ trip_id: TRIP, status: 'in_progress', started_at: '2026-12-18T07:25:00+02:00' });
    const { onChanged, result } = await setup();
    await act(() => {
      result.current.start();
    });
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(mockCalls).toEqual([{ name: 'start_trip', args: { p_trip_id: TRIP } }]);
  });

  it('too_early comes back with the time it opens, and reads nothing again', async () => {
    mockRespond = () => raised('too_early', { opens_at: '2026-12-18T07:10:00+02:00' });
    const { onChanged, result } = await setup();
    await act(() => {
      result.current.start();
    });
    await waitFor(() =>
      expect(result.current.notice).toEqual({
        kind: 'error',
        key: 'tripday.tooEarly',
        params: { time: '07:10' },
      }),
    );
    expect(onChanged).not.toHaveBeenCalled();
  });

  it("a retry after a failure keeps the tap's id; the next tap after a success has a new one", async () => {
    const answers = [offline, here, here];
    mockRespond = () => answers.shift() ?? here;
    const { result } = await setup();
    for (const times of [1, 2, 3]) {
      await act(() => {
        result.current.here(BOOKING);
      });
      await waitFor(() => expect(mockCalls).toHaveLength(times));
      await waitFor(() => expect(result.current.busy).toBe(false));
    }
    const ids = mockCalls.map((c) => c.args['p_client_event_id']);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[1]);
    expect(result.current.notice).toBeNull();
  });

  it('Absent sends mark_absent for the booking', async () => {
    mockRespond = () => ok({ booking_id: BOOKING, status: 'no_show', outcome: 'no_show' });
    const { result } = await setup();
    await act(() => {
      result.current.absent(BOOKING);
    });
    await waitFor(() => expect(mockCalls).toHaveLength(1));
    expect(mockCalls[0]).toMatchObject({ name: 'mark_absent', args: { p_booking_id: BOOKING } });
  });

  it('an early Arrived waits for the yes, then records it with the confirmation', async () => {
    const answers = [raised('confirm_early_required'), arrival];
    mockRespond = () => answers.shift() ?? arrival;
    const { onChanged, result } = await setup();
    await act(() => {
      result.current.arrived();
    });
    await waitFor(() => expect(result.current.notice).toEqual({ kind: 'early' }));
    await act(() => {
      result.current.arrived(true);
    });
    await waitFor(() => expect(onChanged).toHaveBeenCalledTimes(1));
    expect(mockCalls[0]?.args).toMatchObject({ p_source: 'driver_tap', p_booking_ids: null });
    expect(mockCalls[0]?.args).not.toHaveProperty('p_confirm_early');
    expect(mockCalls[1]?.args).toMatchObject({ p_confirm_early: true });
    expect(result.current.notice).toBeNull();
  });

  describe('live sharing after Start trip (04 §5.2)', () => {
    const started = ok({
      trip_id: TRIP,
      status: 'in_progress',
      started_at: '2026-12-18T07:25:00+02:00',
    });

    it('begins sharing for the trip only after start_trip worked, once', async () => {
      mockRespond = () => started;
      const { onChanged, result } = await setup();
      await act(() => {
        result.current.start();
      });
      await waitFor(() => expect(mockBegun).toHaveLength(1));
      expect(mockBegun[0]?.tripId).toBe(TRIP);
      expect(onChanged).toHaveBeenCalledTimes(1);
      expect(result.current.notice).toBeNull();
    });

    it('begins nothing when start_trip is refused', async () => {
      mockRespond = () => raised('too_early', { opens_at: '2026-12-18T07:10:00+02:00' });
      const { result } = await setup();
      await act(() => {
        result.current.start();
      });
      await waitFor(() => expect(result.current.notice).not.toBeNull());
      expect(mockBegun).toEqual([]);
    });

    it('begins nothing for the other taps', async () => {
      mockRespond = () => here;
      const { result } = await setup();
      await act(() => {
        result.current.here(BOOKING);
      });
      await waitFor(() => expect(mockCalls).toHaveLength(1));
      await waitFor(() => expect(result.current.busy).toBe(false));
      expect(mockBegun).toEqual([]);
    });

    it.each([
      ['services_off', 'live.notShared.services_off'],
      ['permission_denied', 'live.notShared.permission_denied'],
      ['precise_required', 'live.notShared.precise_required'],
      ['consent_required', 'live.notShared.consent_required'],
      ['unavailable', 'live.notShared.unavailable'],
    ])(
      'tells the driver when sharing did not start (%s), and the trip still started',
      async (reason, key) => {
        mockRespond = () => started;
        mockOutcome = { kind: 'not_shared', reason };
        const { onChanged, result } = await setup();
        await act(() => {
          result.current.start();
        });
        await waitFor(() =>
          expect(result.current.notice).toEqual({ kind: 'error', key, params: {} }),
        );
        expect(onChanged).toHaveBeenCalledTimes(1);
      },
    );

    it.each([
      ['expired', 'live.ended.cap'],
      ['restart_failed', 'live.ended.stopped'],
      ['ended', 'live.ended.stopped'],
    ] as const)('tells the driver when sharing stopped by itself (%s)', async (reason, key) => {
      mockRespond = () => started;
      const { result } = await setup();
      await act(() => {
        result.current.start();
      });
      await waitFor(() => expect(mockBegun).toHaveLength(1));
      await act(() => {
        mockBegun[0]?.onStopped(reason);
      });
      expect(result.current.notice).toEqual({ kind: 'error', key, params: {} });
    });
  });
});
