// The shell's handling of a tapped push (05 §11 Tap; B25): once the boot let the member in, the tap that
// opened the app and each later tap open their screen once, and the row is marked read.
import { renderHook } from '@testing-library/react-native';
import type { PushTap, PushTapPort } from '../../../lib/push';
import { usePushOpen } from '../usePushOpen';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../../../lib/push-native', () => ({ appPushTaps: () => undefined }));
jest.mock('../../../lib/supabase', () => ({ getSupabase: () => undefined }));

const ID = '00000000-0000-4000-8000-000000000031';
const REQUEST = '7b9d1f3a-5c7e-4a9b-8d1f-3a5c7e9b1d2f';

function fakeTaps(launch: PushTap | null = null) {
  let listener: ((tap: PushTap) => void) | null = null;
  const remove = jest.fn(() => {
    listener = null;
  });
  const takeLaunchTap = jest.fn(() => Promise.resolve(launch));
  const port: PushTapPort = {
    onTap: (next) => {
      listener = next;
      return { remove };
    },
    takeLaunchTap,
  };
  return {
    port,
    tap: (tap: PushTap) => listener?.(tap),
    remove,
    takeLaunchTap,
    listening: () => listener !== null,
  };
}

function fakeClient() {
  const calls: { name: string; args: unknown }[] = [];
  const client = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: () => {
        calls.push({ name, args });
        if (name === 'list_notifications') {
          return Promise.resolve({
            data: {
              notifications: [
                {
                  id: ID,
                  type: 'request.created',
                  ctx: { request_id: REQUEST },
                  deep_link: null,
                  created_at: '2026-12-15T07:00:00Z',
                  read_at: null,
                },
              ],
              has_more: false,
            },
            error: null,
            status: 200,
          });
        }
        return Promise.resolve({ data: { marked: 1 }, error: null, status: 200 });
      },
    }),
  };
  return { client, calls };
}

async function flush() {
  for (let round = 0; round < 6; round += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}
const REQUEST_ROUTE = { pathname: '/request/[requestId]', params: { requestId: REQUEST } };

beforeEach(() => {
  jest.clearAllMocks();
});

describe('usePushOpen', () => {
  it('does nothing until the boot let the member in: no tap is read, none is listened to', async () => {
    const taps = fakeTaps({ key: 'launch-1', data: { type: 'request.created', id: ID } });
    const { client } = fakeClient();
    await renderHook(() => usePushOpen({ active: false, port: taps.port, client }));
    await flush();
    expect(taps.takeLaunchTap).not.toHaveBeenCalled();
    expect(taps.listening()).toBe(false);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('opens the screen of the push that opened the app, then marks that row read', async () => {
    const taps = fakeTaps({ key: 'launch-1', data: { type: 'request.created', id: ID } });
    const { client, calls } = fakeClient();
    await renderHook(() => usePushOpen({ active: true, port: taps.port, client }));
    await flush();
    expect(mockPush).toHaveBeenCalledWith(REQUEST_ROUTE);
    expect(calls.map(({ name }) => name)).toEqual([
      'list_notifications',
      'mark_notifications_read',
    ]);
    expect(calls[1]?.args).toEqual({ p_ids: [ID] });
  });

  it('opens each later tap once, even when the same delivery is handed over twice', async () => {
    const taps = fakeTaps();
    const { client } = fakeClient();
    await renderHook(() => usePushOpen({ active: true, port: taps.port, client }));
    await flush();
    const tap = { key: 'delivery-7', data: { type: 'request.created', id: ID } };
    taps.tap(tap);
    taps.tap(tap);
    await flush();
    expect(mockPush).toHaveBeenCalledTimes(1);
    expect(mockPush).toHaveBeenCalledWith(REQUEST_ROUTE);
  });

  it('ignores a push whose data names no row, and reads nothing for it', async () => {
    const taps = fakeTaps();
    const { client, calls } = fakeClient();
    await renderHook(() => usePushOpen({ active: true, port: taps.port, client }));
    await flush();
    taps.tap({ key: 'other-app', data: { url: 'https://example.test/x' } });
    await flush();
    expect(mockPush).not.toHaveBeenCalled();
    expect(calls).toHaveLength(0);
  });

  it('stops listening when the shell goes, and opens nothing that answers after that', async () => {
    const taps = fakeTaps();
    const { client } = fakeClient();
    const { unmount } = await renderHook(() =>
      usePushOpen({ active: true, port: taps.port, client }),
    );
    await flush();
    taps.tap({ key: 'delivery-8', data: { type: 'request.created', id: ID } });
    await unmount();
    await flush();
    expect(taps.remove).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });
});
