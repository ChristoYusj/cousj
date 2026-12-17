// The Chats tab's data hook (B35 part 3b; 05 §2: a screen calls hooks, the hooks call the api-client).
// useChats() reads list_conversations once per mount under 05 §4.4's 10 s, in the server's order (open
// first, then newest first), and retry() reads again while the error stays, `retrying`. A read still running
// when the screen goes is aborted and its answer dropped. lib/supabase is a fake ConversationListClient.
import type { ConversationListClient } from '@cousj/api-client';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { getTabCounts, resetTabCounts } from '../../../lib/tab-count-store';
import { CHATS_READ_TIMEOUT_MS, useChats } from '../queries';

type Answer = { data: unknown; error: unknown; status: number };

interface Call {
  name: string;
  signal: AbortSignal;
  answer: (value: Answer) => void;
  fail: (reason: unknown) => void;
}

/** Every call the hook made, in order; each waits until the test answers it. */
const calls: Call[] = [];

const mockClient: ConversationListClient = {
  rpc: (name: 'list_conversations') => ({
    abortSignal: (signal: AbortSignal) =>
      new Promise<Answer>((resolve, reject) => {
        calls.push({ name, signal, answer: resolve, fail: reject });
      }),
  }),
};

jest.mock('../../../lib/supabase', () => ({ getSupabase: () => mockClient }));

const ids = {
  one: '3a000000-0000-4000-8000-000000000001',
  member: '3a000000-0000-4000-8000-0000000000a1',
  trip: '3a000000-0000-4000-8000-0000000000b1',
  campus: '3a000000-0000-4000-8000-0000000000c1',
};

const rawThread = {
  id: ids.one,
  role: 'passenger',
  other_member: { id: ids.member, first_name: 'Karim', last_name: 'Haddad', verified: true },
  trip: {
    id: ids.trip,
    status: 'scheduled',
    direction: 'to_campus',
    campus: { id: ids.campus, code: 'CSH', short_name: 'Sciences' },
    departure_at: '2026-12-16T05:30:00+00:00',
  },
  last_message: {
    kind: 'text',
    excerpt: "I'll be at the bus stop",
    quick_reply_code: null,
    removed: false,
    at: '2026-12-15T05:12:00+00:00',
    is_mine: false,
  },
  unread_count: 2,
  state: 'open',
  opened_at: '2026-12-14T08:00:00+00:00',
  read_only_at: '2026-12-17T08:00:00+00:00',
  purge_after: '2027-01-16T08:00:00+00:00',
  other_read_at: null,
};

/** Answers or fails a call inside act, as the state change needs. */
async function settleCall(run: () => void): Promise<void> {
  await act(() => {
    run();
  });
}

const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });

beforeEach(() => {
  calls.length = 0;
  resetTabCounts();
});

describe('useChats (B35 3b)', () => {
  it('starts loading, calls list_conversations once, then holds the threads in the server order', async () => {
    const { result } = await renderHook(() => useChats());
    expect(result.current.query).toEqual({ status: 'loading' });
    expect(calls.map((call) => call.name)).toEqual(['list_conversations']);
    await settleCall(() => calls[0]?.answer(ok([rawThread, { ...rawThread, id: ids.member }])));
    await waitFor(() => expect(result.current.query.status).toBe('ready'));
    const query = result.current.query;
    if (query.status !== 'ready') throw new Error('not ready');
    expect(query.conversations.map((c) => c.id)).toEqual([ids.one, ids.member]);
    expect(query.conversations[0]?.otherMember?.firstName).toBe('Karim');
    expect(calls).toHaveLength(1);
  });

  it('holds an empty list as ready with no threads', async () => {
    const { result } = await renderHook(() => useChats());
    await settleCall(() => calls[0]?.answer(ok([])));
    await waitFor(() =>
      expect(result.current.query).toEqual({ status: 'ready', conversations: [] }),
    );
  });

  it('reads an error as an error, then retry() reads again, keeps the error retrying, then shows the list', async () => {
    const { result } = await renderHook(() => useChats());
    await settleCall(() =>
      calls[0]?.answer({ data: null, error: { code: 'PGRST301', message: 'x' }, status: 401 }),
    );
    await waitFor(() => expect(result.current.query.status).toBe('error'));
    await act(() => {
      result.current.retry();
    });
    expect(result.current.query).toMatchObject({ status: 'error', retrying: true });
    expect(calls).toHaveLength(2);
    await settleCall(() => calls[1]?.answer(ok([rawThread])));
    await waitFor(() => expect(result.current.query.status).toBe('ready'));
  });

  it('reads a client that throws as the unknown error', async () => {
    const { result } = await renderHook(() => useChats());
    await settleCall(() => calls[0]?.fail(new Error('boom')));
    await waitFor(() =>
      expect(result.current.query).toEqual({
        status: 'error',
        error: { code: 'unknown', params: {} },
        retrying: false,
      }),
    );
  });

  it('aborts a read that has not answered in 10 s, which reads as timeout', async () => {
    jest.useFakeTimers();
    try {
      const { result } = await renderHook(() => useChats());
      expect(CHATS_READ_TIMEOUT_MS).toBe(10_000);
      await act(() => {
        jest.advanceTimersByTime(CHATS_READ_TIMEOUT_MS);
      });
      expect(calls[0]?.signal.aborted).toBe(true);
      // supabase-js answers an aborted call with status 0, which the api-client reads as the time limit.
      await settleCall(() =>
        calls[0]?.answer({ data: null, error: { message: 'AbortError' }, status: 0 }),
      );
      await waitFor(() =>
        expect(result.current.query).toMatchObject({
          status: 'error',
          error: { code: 'timeout' },
        }),
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it('aborts the read in flight when the screen goes, and drops its answer', async () => {
    const { result, unmount } = await renderHook(() => useChats());
    await unmount();
    expect(calls[0]?.signal.aborted).toBe(true);
    await settleCall(() => calls[0]?.answer(ok([rawThread])));
    expect(result.current.query).toEqual({ status: 'loading' });
  });

  it('refresh() reads again without clearing the list, aborting a read still running, and shows the new list', async () => {
    const { result } = await renderHook(() => useChats());
    await settleCall(() => calls[0]?.answer(ok([])));
    await waitFor(() => expect(result.current.query.status).toBe('ready'));
    await act(() => {
      result.current.refresh();
    });
    expect(calls).toHaveLength(2);
    // Still the empty list while the new read runs: no flash of the placeholder.
    expect(result.current.query).toEqual({ status: 'ready', conversations: [] });
    await settleCall(() => calls[1]?.answer(ok([rawThread])));
    await waitFor(() =>
      expect(
        result.current.query.status === 'ready' && result.current.query.conversations.length,
      ).toBe(1),
    );
    await act(() => {
      result.current.refresh();
    });
    await act(() => {
      result.current.refresh();
    });
    expect(calls[2]?.signal.aborted).toBe(true);
  });

  it('keeps the list when a refresh fails', async () => {
    const { result } = await renderHook(() => useChats());
    await settleCall(() => calls[0]?.answer(ok([rawThread])));
    await waitFor(() => expect(result.current.query.status).toBe('ready'));
    await act(() => {
      result.current.refresh();
    });
    await settleCall(() => calls[1]?.answer({ data: null, error: { message: 'x' }, status: 0 }));
    expect(result.current.query.status).toBe('ready');
  });
});

describe('useChats: the Chats badge (05 §3.3)', () => {
  it('publishes how many threads have something unread, and the new count after a refresh', async () => {
    const { result } = await renderHook(() => useChats());
    await settleCall(() =>
      calls[0]?.answer(ok([rawThread, { ...rawThread, id: ids.member, unread_count: 0 }])),
    );
    await waitFor(() => expect(getTabCounts().chats).toBe(1));
    await act(() => {
      result.current.refresh();
    });
    await settleCall(() => calls[1]?.answer(ok([])));
    await waitFor(() => expect(getTabCounts().chats).toBe(0));
  });

  it('leaves the count alone when the read fails', async () => {
    await renderHook(() => useChats());
    await settleCall(() => calls[0]?.fail(new Error('boom')));
    expect(getTabCounts().chats).toBe(0);
  });
});
