// B12: the Realtime side of @cousj/api-client (design 01 §12, §7.4; 05 §8; PLAN trap F14). Every client it
// makes speaks the pinned protocol version, so the WAF integration sheet can name the frame types, and it
// hands each refreshed access token to the socket, so a long session keeps its private channels.
import { describe, expect, it, vi } from 'vitest';
import { REALTIME_FRAMES, REALTIME_VSN, bindRealtimeAuth, createClient } from '../index.ts';

const URL = 'http://127.0.0.1:54321';
const KEY = 'sb_publishable_unit-test-only';

describe('the pinned Realtime protocol version (01 §12, §7.4)', () => {
  // Changing the pin changes the frames the WAF sees (vsn 2.0.0 adds binary frames): this test turns red, and
  // the integration sheet (01 §7.4) and REALTIME_FRAMES change with it.
  it('is 1.0.0, which sends text frames with JSON only', () => {
    expect(REALTIME_VSN).toBe('1.0.0');
    expect(REALTIME_FRAMES).toEqual(['text']);
  });

  it('reaches the socket of every client createClient makes, and its URL', () => {
    const client = createClient(URL, KEY, { auth: { persistSession: false } });
    expect(client.realtime.vsn).toBe('1.0.0');
    expect(new globalThis.URL(client.realtime.endpointURL()).searchParams.get('vsn')).toBe('1.0.0');
  });

  it("wins over a caller's own vsn, and keeps the caller's other Realtime options", () => {
    const client = createClient(URL, KEY, {
      auth: { persistSession: false },
      realtime: { vsn: '2.0.0', heartbeatIntervalMs: 25_000 },
    });
    expect(client.realtime.vsn).toBe('1.0.0');
    expect(client.realtime.heartbeatIntervalMs).toBe(25_000);
  });
});

describe('realtime.setAuth on every token refresh (PLAN F14; 01 §12; 05 §8)', () => {
  type Listener = (event: string, session: { access_token: string } | null) => void;
  function fake() {
    let listener: Listener | undefined;
    const unsubscribe = vi.fn();
    const client = {
      auth: {
        onAuthStateChange: (callback: Listener) => {
          listener = callback;
          return { data: { subscription: { unsubscribe } } };
        },
      },
      realtime: { setAuth: vi.fn(() => Promise.resolve()) },
    };
    return {
      client,
      unsubscribe,
      emit: (event: string, session: { access_token: string } | null) => listener?.(event, session),
    };
  }

  it('hands the refreshed token to the socket', () => {
    const { client, emit } = fake();
    bindRealtimeAuth(client);
    emit('TOKEN_REFRESHED', { access_token: 'refreshed' });
    expect(client.realtime.setAuth).toHaveBeenCalledExactlyOnceWith('refreshed');
  });

  it('does so on sign-in too, and on nothing else', () => {
    const { client, emit } = fake();
    bindRealtimeAuth(client);
    emit('SIGNED_IN', { access_token: 'first' });
    emit('USER_UPDATED', { access_token: 'first' });
    emit('TOKEN_REFRESHED', null);
    expect(client.realtime.setAuth.mock.calls).toEqual([['first']]);
  });

  it('returns the subscription, so a caller can stop it', () => {
    const { client, unsubscribe } = fake();
    bindRealtimeAuth(client).unsubscribe();
    expect(unsubscribe).toHaveBeenCalledOnce();
  });
});
