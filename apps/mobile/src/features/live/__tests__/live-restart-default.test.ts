// B38a client part 4b: the real ports of watchLiveRestart (start_live_session under a 15 s limit), with the
// api-client and the task mocked. A start that fails, is malformed or hangs must come back as null, so sharing stops.
import { watchLiveRestart } from '../live-restart';
import * as task from '../live-task';

const mockStart = jest.fn<Promise<unknown>, unknown[]>();
const mockSubscribe = jest.fn<unknown, unknown[]>();
type Heard = { onRestart: (restart: { sessionId: string }) => void };
jest.mock('@cousj/api-client', () => ({
  startLiveSession: (...args: unknown[]) => mockStart(...args),
  subscribeLiveRestart: (...args: unknown[]) => mockSubscribe(...args),
}));
jest.mock('../../../lib/supabase', () => ({ getSupabase: () => ({ marker: 'client' }) }));
jest.mock('../live-task', () => ({
  activeLiveSessionId: jest.fn(),
  switchLiveTopic: jest.fn(() => Promise.resolve()),
  stopLiveSharing: jest.fn(() => Promise.resolve()),
}));

const S1 = 'a3a00000-0000-4000-8000-000000000001';
const S2 = 'a3a00000-0000-4000-8000-000000000002';
const TRIP = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const UID = '3c9d1e2f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const next = { sessionId: S2, topic: `live:${S2}`, expiresAt: '2026-12-19T09:30:00+00:00' };

async function restart() {
  let onRestart: ((restart: { sessionId: string }) => void) | undefined;
  mockSubscribe.mockImplementation((_client, _uid, handlers) => {
    onRestart = (handlers as Heard).onRestart;
    return { unsubscribe: jest.fn() };
  });
  watchLiveRestart(UID, TRIP);
  onRestart?.({ sessionId: S1 });
  for (let i = 0; i < 10; i += 1) await Promise.resolve();
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  (task.activeLiveSessionId as jest.Mock).mockReturnValue(S1);
});
afterEach(() => jest.useRealTimers());

describe('watchLiveRestart with its real ports', () => {
  it('starts the session for the trip with the user topic of the driver, then switches to what it returned', async () => {
    mockStart.mockResolvedValue({ data: next, error: null });
    await restart();
    expect(mockSubscribe).toHaveBeenCalledWith({ marker: 'client' }, UID, expect.any(Object));
    expect(mockStart).toHaveBeenCalledWith(
      { marker: 'client' },
      { tripId: TRIP },
      expect.any(AbortSignal),
    );
    expect(task.switchLiveTopic).toHaveBeenCalledWith({ sessionId: S2, topic: `live:${S2}` });
    expect(task.stopLiveSharing).not.toHaveBeenCalled();
  });

  it.each([
    ['an error answer', { data: null, error: { code: 'invalid_state' } }],
    ['a rejected call', Promise.reject(new Error('network'))],
  ])('stops sharing on %s', async (_name, answer) => {
    mockStart.mockReturnValue(answer instanceof Promise ? answer : Promise.resolve(answer));
    await restart();
    expect(task.switchLiveTopic).not.toHaveBeenCalled();
    expect(task.stopLiveSharing).toHaveBeenCalledTimes(1);
  });

  it('aborts a start that takes over 15 s and stops sharing', async () => {
    let signal: AbortSignal | undefined;
    mockStart.mockImplementation(
      (...args: unknown[]) =>
        new Promise((resolve) => {
          const given = args[2] as AbortSignal;
          signal = given;
          given.addEventListener('abort', () =>
            resolve({ data: null, error: { code: 'aborted' } }),
          );
        }),
    );
    await restart();
    expect(task.stopLiveSharing).not.toHaveBeenCalled();
    jest.advanceTimersByTime(15_000);
    for (let i = 0; i < 10; i += 1) await Promise.resolve();
    expect(signal?.aborted).toBe(true);
    expect(task.stopLiveSharing).toHaveBeenCalledTimes(1);
  });
});
