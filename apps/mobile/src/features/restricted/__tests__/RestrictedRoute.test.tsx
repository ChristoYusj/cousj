// M09's route (05 §5 M09, §3.2 `restricted.tsx`, §6.1): RestrictedRoute reads get_my_account_state() under
// the 10 s limit and gives the pure RestrictedScreen its state and its four actions. A running suspension or
// a ban shows M09; a state that reads `active` (the suspension ended) goes back to the index, where the boot
// flow decides; a failed read is the error state with Try again. The rows open 05 §3.2's paths, and Sign out
// is 05 §6.1's step 3 (the local sign-out) before the index. The account state is fictitious.
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithI18n } from '../../../test/render';
import { RestrictedRoute } from '../index';

type Answer = { data: unknown; error: unknown; status: number };

const mockRouter = { push: jest.fn(), replace: jest.fn() };
const mockAnswers: Answer[] = [];
const mockRpc = jest.fn();
const mockSignOut = jest.fn();

// The rest of expo-router stays real: the root layout's theme provider takes the navigation theme from it.
jest.mock('expo-router', () => ({
  ...jest.requireActual<Record<string, unknown>>('expo-router'),
  useRouter: () => mockRouter,
}));
jest.mock('../../../lib/supabase', () => ({
  getSupabase: () => ({ rpc: mockRpc, auth: { signOut: mockSignOut } }),
}));

// 00:30 on Mon 12 Oct in Beirut (UTC+3 in October), still Sun 11 Oct in UTC: the date is Beirut's.
const UNTIL = '2026-10-11T21:30:00Z';

/** get_my_account_state()'s answer as the server sends it (02 §7.1), with the given status. */
function state(status: 'active' | 'suspended' | 'banned'): Answer {
  return {
    data: {
      status,
      suspended_until: status === 'suspended' ? UNTIL : null,
      status_changed_at: '2026-10-05T09:00:00Z',
      onboarded: true,
      onboarded_at: '2026-09-14T08:00:00Z',
      age_confirmed: true,
      documents_awaiting: [],
      driver_attested: false,
      locale: 'en',
      accept_invites: true,
      deletion_requested_at: null,
    },
    error: null,
    status: 200,
  };
}

/** A fetch that failed before any answer: supabase-js resolves it with status 0 (transport-error.ts). */
const NO_NETWORK: Answer = {
  data: null,
  error: { message: 'TypeError: Network request failed' },
  status: 0,
};

beforeEach(() => {
  jest.clearAllMocks();
  mockAnswers.length = 0;
  mockRpc.mockImplementation(() => ({
    abortSignal: () => Promise.resolve(mockAnswers.shift() ?? NO_NETWORK),
  }));
  mockSignOut.mockResolvedValue({ error: null });
});

async function open(...answers: Answer[]) {
  mockAnswers.push(...answers);
  await renderWithI18n(<RestrictedRoute />);
}

describe('RestrictedRoute: M09 wired to get_my_account_state() (05 §5 M09)', () => {
  it('reads the account state once, with an abort signal', async () => {
    await open(state('banned'));
    await screen.findByRole('header', { name: 'Account closed' });
    expect(mockRpc).toHaveBeenCalledTimes(1);
    expect(mockRpc).toHaveBeenCalledWith('get_my_account_state');
  });

  it('while the read runs: the loading placeholder, said as "Loading your account", and no action', async () => {
    mockRpc.mockImplementation(() => ({ abortSignal: () => new Promise<Answer>(() => undefined) }));
    await renderWithI18n(<RestrictedRoute />);
    // The Skeleton shows after 300 ms (05 §4.1 S-LOAD).
    expect(await screen.findByLabelText('Loading your account')).toBeOnTheScreen();
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('a running suspension: "Account suspended" and the Beirut date', async () => {
    await open(state('suspended'));
    expect(await screen.findByRole('header', { name: 'Account suspended' })).toBeOnTheScreen();
    expect(screen.getByText('Until Mon 12 Oct')).toBeOnTheScreen();
    // No reason until B40 brings the moderator's reason code.
    expect(screen.queryByText(/Reason/u)).toBeNull();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('a ban: "Account closed", with no date', async () => {
    await open(state('banned'));
    expect(await screen.findByRole('header', { name: 'Account closed' })).toBeOnTheScreen();
    expect(screen.queryByText(/Until/u)).toBeNull();
    expect(mockRouter.replace).not.toHaveBeenCalled();
  });

  it('an ended suspension reads active: back to the index, where the boot flow decides', async () => {
    await open(state('active'));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByRole('header')).toBeNull();
  });

  it('a failed read: the error state, and Try again reads again', async () => {
    await open(NO_NETWORK, state('suspended'));
    expect(
      await screen.findByText('No connection. Check your network and try again.'),
    ).toBeOnTheScreen();
    expect(screen.queryByRole('header')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('header', { name: 'Account suspended' })).toBeOnTheScreen();
    expect(mockRpc).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['Download my data', '/privacy/export'],
    ['Delete my account', '/privacy/delete'],
    ['Help & contact', '/help'],
  ])('the %s row opens %s', async (name, path) => {
    await open(state('suspended'));
    await fireEvent.press(await screen.findByRole('button', { name }));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
    expect(mockRouter.push).toHaveBeenCalledWith(path);
    expect(mockSignOut).not.toHaveBeenCalled();
  });

  it('Sign out signs out on this phone only, then goes back to the index', async () => {
    await open(state('banned'));
    await fireEvent.press(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith('/'));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(mockSignOut.mock.invocationCallOrder[0]).toBeLessThan(
      mockRouter.replace.mock.invocationCallOrder[0] ?? 0,
    );
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});
