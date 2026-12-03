// The person card's (M35) and the faculty picker's (M44) data hooks (B26; 05 §2: a screen calls hooks, the
// hooks call the api-client). usePersonCard(userId) reads get_person_card under 05 §4.4's 10 s and keeps
// `not_found`, the one answer for a member outside the ride context, a blocked one and an unknown id (08 §6.4),
// apart from the other errors, so the route shows M68 and never says "blocked" (05 M68). useFaculties() reads
// list_faculties once per mount. A read left behind (another userId, the screen gone) is aborted and its answer
// dropped. lib/supabase is a fake PersonCardClient and FacultyListClient; the persona and faculty are fixtures.
import type { Faculty, FacultyListClient, PersonCardClient } from '@cousj/api-client';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import {
  PROFILE_READ_TIMEOUT_MS,
  useFaculties,
  usePersonCard,
  type FacultiesQuery,
  type PersonCardQuery,
} from '../profile-reads-queries';

type Answer = { data: unknown; error: unknown; status: number };

interface Call {
  name: string;
  args: unknown;
  signal: AbortSignal;
  answer: (value: Answer) => void;
  fail: (reason: unknown) => void;
}

/** Every call the hooks made, in order; each waits until the test answers it. */
const calls: Call[] = [];

const mockClient: PersonCardClient & FacultyListClient = {
  rpc: (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) =>
      new Promise<Answer>((resolve, reject) => {
        calls.push({ name, args, signal, answer: resolve, fail: reject });
      }),
  }),
};

jest.mock('../../../lib/supabase', () => ({ getSupabase: () => mockClient }));

const mayaId = '5b000000-0000-4000-8000-000000000001';
const jadId = '5b000000-0000-4000-8000-000000000002';

const card = {
  id: mayaId,
  first_name: 'Maya',
  last_name: 'Khoury',
  verified: true,
  faculty: { code: 'FTEST', name: 'Faculty of Testing' },
  is_demo: false,
};
const mayaCard = {
  id: mayaId,
  firstName: 'Maya',
  lastName: 'Khoury',
  verified: true,
  faculty: { code: 'FTEST', name: 'Faculty of Testing' },
  isDemo: false,
};
const jadCard = {
  ...mayaCard,
  id: jadId,
  firstName: 'Jad',
  lastName: 'Tannous',
  verified: false,
  faculty: null,
};

// Out of code and name order: the hook keeps the server's order.
const faculties = [
  { code: 'PSG_IT', name: 'IT service', kind: 'service', campus_id: null },
  { code: 'FTEST', name: 'Faculty of Testing', kind: 'faculty', campus_id: null },
];
const parsedFaculties: Faculty[] = [
  { code: 'PSG_IT', name: 'IT service', kind: 'service', campusId: null },
  { code: 'FTEST', name: 'Faculty of Testing', kind: 'faculty', campusId: null },
];

const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
const NOT_FOUND: Answer = {
  data: null,
  error: { code: 'PT404', message: 'not_found', details: null, hint: 'errors.not_found' },
  status: 404,
};
const INACTIVE: Answer = {
  data: null,
  error: {
    code: 'PT403',
    message: 'account_inactive',
    details: '{"reason":"suspended"}',
    hint: 'errors.account_inactive',
  },
  status: 403,
};
// supabase-js resolves a fetch that failed, or was aborted, with status 0 (postgrest-js).
const NO_ANSWER: Answer = { data: null, error: { message: 'Network request failed' }, status: 0 };
const ABORTED: Answer = { data: null, error: { message: 'AbortError' }, status: 0 };

/** The newest call, once the hook has made it. */
async function nextCall(count: number): Promise<Call> {
  await waitFor(() => expect(calls).toHaveLength(count));
  const call = calls[count - 1];
  if (call === undefined) throw new Error(`no call ${count}`);
  return call;
}

/** Answers a call inside act, as the answer's state change needs. */
async function answer(call: Call, value: Answer): Promise<void> {
  await act(() => {
    call.answer(value);
  });
}

beforeEach(() => {
  calls.length = 0;
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/**
 * Counts the hooks' state updates. React 19 logs nothing for an update after unmount, so a late answer that
 * reached setState would pass unseen. The spy is on the real module object: `import * as` is a copy of it.
 */
function countStateUpdates(): { count: () => number; hooked: () => boolean } {
  const react = jest.requireActual<typeof import('react')>('react');
  const useState = react.useState;
  let updates = 0;
  const spy = jest.spyOn(react, 'useState').mockImplementation(((initial: unknown) => {
    const [value, set] = useState(initial);
    const counted = (next: unknown) => {
      updates += 1;
      set(next);
    };
    return [value, counted];
  }) as typeof react.useState);
  return { count: () => updates, hooked: () => spy.mock.calls.length > 0 };
}

describe('usePersonCard: M35', () => {
  it('reads get_person_card with p_user_id only, under an abort signal, and is ready with the card', async () => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    expect(result.current.query).toEqual({ status: 'loading' });
    const call = await nextCall(1);
    expect(call.name).toBe('get_person_card');
    expect(call.args).toEqual({ p_user_id: mayaId });
    expect(call.signal).toBeInstanceOf(AbortSignal);
    await answer(call, ok(card));
    expect(result.current.query).toEqual<PersonCardQuery>({ status: 'ready', card: mayaCard });
    expect(calls).toHaveLength(1);
  });

  it('keeps the mark only as the boolean verified: no date, no role, no e-mail reaches the hook', async () => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    const extra = {
      ...card,
      verified_at: '2026-11-20T08:00:00+00:00',
      role: 'student',
      badge: 'student',
      email: 'maya.khoury@student.cousj.test',
    };
    await answer(await nextCall(1), ok(extra));
    expect(result.current.query).toEqual({ status: 'ready', card: mayaCard });
    expect(JSON.stringify(result.current.query)).not.toMatch(/verified_at|role|badge|email|2026/);
  });

  it('makes not_found its own state, with no error in it, apart from every other error', async () => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    await answer(await nextCall(1), NOT_FOUND);
    expect(result.current.query).toEqual<PersonCardQuery>({ status: 'notFound' });
  });

  it.each([
    ['account_inactive', INACTIVE, { code: 'account_inactive', params: { reason: 'suspended' } }],
    ['a malformed answer', ok({ ...card, verified: 'yes' }), { code: 'unknown', params: {} }],
    ['a card of another member', ok({ ...card, id: jadId }), { code: 'unknown', params: {} }],
    ['no connection', NO_ANSWER, { code: 'network', params: {} }],
  ])('makes %s an error, never notFound', async (_name, value, error) => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    await answer(await nextCall(1), value);
    expect(result.current.query).toMatchObject({ status: 'error', error, retrying: false });
  });

  it('makes a call that rejects the unknown error, keeping nothing it said', async () => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    const call = await nextCall(1);
    await act(() => {
      call.fail(new Error('maya.khoury@student.cousj.test'));
    });
    expect(result.current.query).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
      retrying: false,
    });
  });

  it('is notFound for an id that is not a UUID (a bad deep link), and never calls the server', async () => {
    const { result } = await renderHook(() => usePersonCard('not-a-member'));
    await waitFor(() => expect(result.current.query).toEqual({ status: 'notFound' }));
    expect(calls).toHaveLength(0);
  });

  it('aborts the read after 10 s: the error is timeout, and nothing is aborted before', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() => usePersonCard(mayaId));
    const call = await nextCall(1);
    call.signal.addEventListener('abort', () => call.answer(ABORTED));
    await act(() => {
      jest.advanceTimersByTime(PROFILE_READ_TIMEOUT_MS - 1);
    });
    expect(call.signal.aborted).toBe(false);
    expect(result.current.query).toEqual({ status: 'loading' });
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(call.signal.aborted).toBe(true);
    await waitFor(() =>
      expect(result.current.query).toMatchObject({
        status: 'error',
        error: { code: 'timeout' },
        retrying: false,
      }),
    );
    expect(PROFILE_READ_TIMEOUT_MS).toBe(10_000);
  });

  it('retry reads again: the error stays, retrying, until the new answer comes', async () => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    await answer(await nextCall(1), NO_ANSWER);
    await act(() => {
      result.current.retry();
    });
    expect(result.current.query).toMatchObject({
      status: 'error',
      error: { code: 'network' },
      retrying: true,
    });
    const second = await nextCall(2);
    expect(second.args).toEqual({ p_user_id: mayaId });
    await answer(second, ok(card));
    expect(result.current.query).toEqual({ status: 'ready', card: mayaCard });
  });

  it('a retry that fails again is a new error, no longer retrying', async () => {
    const { result } = await renderHook(() => usePersonCard(mayaId));
    await answer(await nextCall(1), NO_ANSWER);
    await act(() => {
      result.current.retry();
    });
    await answer(await nextCall(2), INACTIVE);
    expect(result.current.query).toMatchObject({
      status: 'error',
      error: { code: 'account_inactive' },
      retrying: false,
    });
  });

  it('when userId changes, aborts the old read and drops its late answer', async () => {
    const { result, rerender } = await renderHook(
      (props: { userId: string }) => usePersonCard(props.userId),
      { initialProps: { userId: mayaId } },
    );
    const first = await nextCall(1);
    await rerender({ userId: jadId });
    expect(first.signal.aborted).toBe(true);
    const second = await nextCall(2);
    expect(second.args).toEqual({ p_user_id: jadId });
    await answer(
      second,
      ok({
        ...card,
        id: jadId,
        first_name: 'Jad',
        last_name: 'Tannous',
        verified: false,
        faculty: null,
      }),
    );
    expect(result.current.query).toEqual({ status: 'ready', card: jadCard });
    // Maya's answer comes after Jad's: it is never shown under Jad's id.
    await answer(first, ok(card));
    expect(result.current.query).toEqual({ status: 'ready', card: jadCard });
  });

  it("never shows the last member's card or error under a new userId: it is loading", async () => {
    const { result, rerender } = await renderHook(
      (props: { userId: string }) => usePersonCard(props.userId),
      { initialProps: { userId: mayaId } },
    );
    await answer(await nextCall(1), ok(card));
    expect(result.current.query).toMatchObject({ status: 'ready' });
    await rerender({ userId: jadId });
    expect(result.current.query).toEqual({ status: 'loading' });
    await answer(await nextCall(2), NOT_FOUND);
    expect(result.current.query).toEqual({ status: 'notFound' });
    await rerender({ userId: mayaId });
    expect(result.current.query).toEqual({ status: 'loading' });
  });

  it('when the screen goes, aborts the read and sets nothing from its answer', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const updates = countStateUpdates();
    const { unmount } = await renderHook(() => usePersonCard(mayaId));
    const call = await nextCall(1);
    await unmount();
    expect(call.signal.aborted).toBe(true);
    const before = updates.count();
    await act(() => {
      call.answer(ok(card));
    });
    expect(updates.hooked()).toBe(true);
    expect(updates.count()).toBe(before);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});

describe('useFaculties: M44', () => {
  it('reads list_faculties once per mount, under an abort signal, in the server order', async () => {
    const { result, rerender } = await renderHook(() => useFaculties());
    expect(result.current.query).toEqual({ status: 'loading' });
    const call = await nextCall(1);
    expect(call.name).toBe('list_faculties');
    expect(call.args).toBeUndefined();
    expect(call.signal).toBeInstanceOf(AbortSignal);
    await answer(call, ok(faculties));
    expect(result.current.query).toEqual<FacultiesQuery>({
      status: 'ready',
      faculties: parsedFaculties,
    });
    await rerender({});
    expect(calls).toHaveLength(1);
  });

  it('is ready with [] when no faculty is active', async () => {
    const { result } = await renderHook(() => useFaculties());
    await answer(await nextCall(1), ok([]));
    expect(result.current.query).toEqual({ status: 'ready', faculties: [] });
  });

  it('is an error on a failure, retrying while retry reads again, then ready', async () => {
    const { result } = await renderHook(() => useFaculties());
    await answer(await nextCall(1), ok([{ code: 'bad code', name: 'x', kind: 'faculty' }]));
    expect(result.current.query).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {}, hint: null },
      retrying: false,
    });
    await act(() => {
      result.current.retry();
    });
    expect(result.current.query).toMatchObject({ status: 'error', retrying: true });
    await answer(await nextCall(2), ok(faculties));
    expect(result.current.query).toEqual({ status: 'ready', faculties: parsedFaculties });
  });

  it('keeps not_found an error here: only the person card has a notFound state', async () => {
    const { result } = await renderHook(() => useFaculties());
    await answer(await nextCall(1), NOT_FOUND);
    expect(result.current.query).toMatchObject({ status: 'error', error: { code: 'not_found' } });
  });

  it('makes a call that rejects the unknown error, keeping nothing it said', async () => {
    const { result } = await renderHook(() => useFaculties());
    const call = await nextCall(1);
    await act(() => {
      call.fail(new Error('maya.khoury@student.cousj.test'));
    });
    expect(result.current.query).toEqual({
      status: 'error',
      error: { code: 'unknown', params: {} },
      retrying: false,
    });
  });

  it('aborts the read after 10 s, as timeout, and nothing is aborted before', async () => {
    jest.useFakeTimers();
    const { result } = await renderHook(() => useFaculties());
    const call = await nextCall(1);
    call.signal.addEventListener('abort', () => call.answer(ABORTED));
    await act(() => {
      jest.advanceTimersByTime(PROFILE_READ_TIMEOUT_MS - 1);
    });
    expect(call.signal.aborted).toBe(false);
    expect(result.current.query).toEqual({ status: 'loading' });
    await act(() => {
      jest.advanceTimersByTime(1);
    });
    expect(call.signal.aborted).toBe(true);
    await waitFor(() =>
      expect(result.current.query).toMatchObject({ status: 'error', error: { code: 'timeout' } }),
    );
  });

  it('when the screen goes, aborts the read and sets nothing from its answer', async () => {
    const errors = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const updates = countStateUpdates();
    const { unmount } = await renderHook(() => useFaculties());
    const call = await nextCall(1);
    await unmount();
    expect(call.signal.aborted).toBe(true);
    const before = updates.count();
    await act(() => {
      call.answer(ok(faculties));
    });
    expect(updates.hooked()).toBe(true);
    expect(updates.count()).toBe(before);
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
  });
});
