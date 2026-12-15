// useHome: get_home once per focus, under the time limit; an answer is ready, a refusal or a throw an error.
import { renderHook, waitFor } from '@testing-library/react-native';
import { useHome } from '../home-queries';

const mockGetHome = jest.fn<Promise<unknown>, [unknown, AbortSignal]>();
jest.mock('@cousj/api-client', () => ({
  getHome: (client: unknown, signal: AbortSignal) => mockGetHome(client, signal),
}));
jest.mock('../../../lib/supabase', () => ({ getSupabase: () => ({}) }));
jest.mock('expo-router', () => {
  const { useEffect } = jest.requireActual<typeof import('react')>('react');
  return { useFocusEffect: (effect: () => () => void) => useEffect(effect, [effect]) };
});

const home = {
  firstName: 'Rana',
  next: null,
  attention: { requestsToAnswer: 0, invites: 0, tripChanges: 0 },
};

describe('useHome', () => {
  beforeEach(() => mockGetHome.mockReset());

  it('reads get_home and answers ready', async () => {
    mockGetHome.mockResolvedValue({ data: home, error: null });
    const { result } = await renderHook(() => useHome());
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', home }));
    expect(result.current.status === 'ready' && result.current.readAt).toBeInstanceOf(Date);
    expect(mockGetHome).toHaveBeenCalledTimes(1);
  });

  it('answers error on a refusal and on a throw, keeping nothing of it', async () => {
    mockGetHome.mockResolvedValue({ data: null, error: { code: 'account_inactive', params: {} } });
    const first = await renderHook(() => useHome());
    await waitFor(() => expect(first.result.current).toEqual({ status: 'error' }));
    mockGetHome.mockRejectedValue(new Error('boom'));
    const second = await renderHook(() => useHome());
    await waitFor(() => expect(second.result.current).toEqual({ status: 'error' }));
  });

  it('aborts the read when the page loses focus', async () => {
    let seen: AbortSignal | undefined;
    mockGetHome.mockImplementation((_client, signal) => {
      seen = signal;
      return new Promise(() => undefined);
    });
    const { unmount } = await renderHook(() => useHome());
    await unmount();
    expect(seen?.aborted).toBe(true);
  });
});
