// The driver's trip writes as hooks (B36 part 4c; 05 M30): useUpdateTrip sends update_trip with the edit_seq
// the driver saw, under 05 §4.4's 10 s. A write keeps one idempotency key per thing asked: a retry after an
// error sends the same key (03 §4.5), a success or another ask starts a new one. A page left while a call runs
// aborts it.
import { act, renderHook } from '@testing-library/react-native';
import { useUpdateTrip } from '../trip-writes';

type Answer = { data: unknown; error: unknown; status: number };
type Call = { name: string; args: Record<string, unknown>; signal: AbortSignal };
const mockCalls: Call[] = [];
let mockRespond: (call: Call) => Promise<Answer> = () => Promise.reject(new Error('unset'));
let mockKeys = 0;

jest.mock('expo-crypto', () => ({
  randomUUID: () => {
    mockKeys += 1;
    return `0000000${String(mockKeys)}-0000-4000-8000-000000000000`;
  },
}));
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args: Record<string, unknown>) => ({
      abortSignal: (signal: AbortSignal) => {
        const call = { name, args, signal };
        mockCalls.push(call);
        return mockRespond(call);
      },
    }),
  }),
}));

const TRIP = '7a1d0c3e-5b2f-4c1a-9e8d-1f2a3b4c5d6e';
const KEY_1 = '00000001-0000-4000-8000-000000000000';
const KEY_2 = '00000002-0000-4000-8000-000000000000';
const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
const refused = (code: string, status: number): Answer => ({
  data: null,
  error: { code: `PT${String(status)}`, message: code, details: '{}' },
  status,
});
beforeEach(() => {
  mockCalls.length = 0;
  mockKeys = 0;
});

describe('useUpdateTrip', () => {
  const input = {
    tripId: TRIP,
    expectedEditSeq: 1,
    patch: { seatsTotal: 3, notes: 'Grey car, by the gate.' },
  };

  it('sends the patch with the edit_seq seen, no quote, no late risk, and a key', async () => {
    mockRespond = () => Promise.resolve(ok({ trip_ids: [TRIP], edit_seq: 2, notified: 1 }));
    const { result } = await renderHook(() => useUpdateTrip());
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.update(input);
    });
    expect(mockCalls[0]).toMatchObject({
      name: 'update_trip',
      args: {
        p_trip_id: TRIP,
        p_expected_edit_seq: 1,
        p_patch: { seats_total: 3, notes: 'Grey car, by the gate.' },
        p_scope: 'occurrence',
        p_ack_late_risk: false,
        p_client_request_id: KEY_1,
      },
    });
    expect(mockCalls[0]?.args).not.toHaveProperty('p_route_quote_id');
    expect(outcome).toEqual({ ok: true, editSeq: 2, notified: 1 });
  });

  it('answers version_conflict as an error, and a retry of the same edit keeps its key', async () => {
    mockRespond = () => Promise.resolve(refused('version_conflict', 409));
    const { result } = await renderHook(() => useUpdateTrip());
    let outcome: unknown;
    await act(async () => {
      outcome = await result.current.update(input);
    });
    expect(outcome).toEqual({ ok: false, error: { code: 'version_conflict', params: {} } });
    await act(async () => {
      await result.current.update(input);
    });
    expect(mockCalls.map((c) => c.args.p_client_request_id)).toEqual([KEY_1, KEY_1]);
  });

  it('starts a new key for another edit, and after a success', async () => {
    mockRespond = () => Promise.resolve(refused('version_conflict', 409));
    const { result } = await renderHook(() => useUpdateTrip());
    await act(async () => {
      await result.current.update(input);
    });
    mockRespond = () => Promise.resolve(ok({ trip_ids: [TRIP], edit_seq: 3, notified: 0 }));
    await act(async () => {
      await result.current.update({ ...input, expectedEditSeq: 2 });
    });
    await act(async () => {
      await result.current.update({ ...input, expectedEditSeq: 2 });
    });
    expect(mockCalls.map((c) => c.args.p_client_request_id)).toEqual([
      KEY_1,
      KEY_2,
      expect.any(String),
    ]);
    expect(mockCalls[2]?.args.p_client_request_id).not.toBe(KEY_2);
  });

  it('sends nothing for a second tap while the first runs, and aborts when the page goes', async () => {
    mockRespond = () => new Promise(() => undefined);
    const { result, unmount } = await renderHook(() => useUpdateTrip());
    let second: unknown = 'unset';
    await act(async () => {
      void result.current.update(input);
      second = await result.current.update(input);
    });
    expect(second).toBeNull();
    expect(mockCalls).toHaveLength(1);
    expect(result.current.submitting).toBe(true);
    await unmount();
    expect(mockCalls[0]?.signal.aborted).toBe(true);
  });
});
