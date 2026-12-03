// M06's route (05 §3.2: `(onboarding)/charter.tsx`; B24): expo-router's SDK 57 helper renders the real route
// file, which re-exports the connected screen, so '/charter' opens "Before you start" with the texts the
// server publishes, and Continue leaves for the index. The Supabase client is a fake; the legal texts are
// fixture placeholders, not real wording.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import Charter from '../app/(onboarding)/charter';
import RootLayout from '../app/_layout';
import { config, fakeBootClient, present } from '../features/boot/__tests__/boot-fakes';

// The root layout's boot gate (B24, 05 §3.1) keeps the account_state_cache in AsyncStorage: its Jest stand-in,
// as router.test.tsx and boot-layout.test.tsx take it.
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
// The gate lets through only a build at or above the config's app.min_version (1.0.0): a 1.0.0 build here.
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

type Answer = { data: unknown; error: unknown; status: number };

const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });

// The server's first run: confirm_age_18 ends it, so the account state read after it is onboarded.
let mockOnboarded = false;

function mockAnswer(name: string, args: { p_kind?: string; p_version?: string } = {}): Answer {
  switch (name) {
    // The gate's read of the public config (with the account state below, it is `needsOnboarding`).
    case 'get_public_config':
      return ok(config());
    case 'get_my_account_state':
      return ok({
        status: 'active',
        suspended_until: null,
        status_changed_at: '2026-11-30T08:00:00+00:00',
        onboarded: mockOnboarded,
        onboarded_at: mockOnboarded ? '2026-11-30T08:05:00+00:00' : null,
        age_confirmed: mockOnboarded,
        documents_awaiting: mockOnboarded ? [] : [{ kind: 'charter', version: 'charter@v1' }],
        driver_attested: false,
        locale: 'en',
        accept_invites: true,
        deletion_requested_at: null,
      });
    case 'get_legal_document':
      return ok({
        kind: 'charter',
        version: 'charter@v1',
        title: 'Fixture charter v1',
        body_md: 'Fixture charter point one.',
        published_at: '2026-11-28T10:00:00+00:00',
      });
    case 'accept_legal_document':
      return ok({ kind: args.p_kind, version: args.p_version, onboarded: false });
    case 'confirm_age_18':
      mockOnboarded = true;
      return ok({ age_confirmed: true, onboarded: true });
    default:
      throw new Error(`unexpected ${name}`);
  }
}

// The gate reads the session (a signed-in member's) and listens for its changes, through the boot fakes' auth.
const mockGateAuth = fakeBootClient(present).client.auth;
jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string, args?: { p_kind?: string; p_version?: string }) => ({
      abortSignal: () => Promise.resolve(mockAnswer(name, args)),
    }),
    auth: { ...mockGateAuth, signOut: () => Promise.resolve({ error: null }) },
  }),
}));

function Home() {
  return null;
}

describe('the charter route (05 §3.2, M06)', () => {
  it("'/charter' opens M06 with the published text, and Continue goes to the index", async () => {
    // Research 13's trap: in SDK 57, renderRouter returns React Native Testing Library 14's render
    // promise with expo-router's helpers (getPathname) attached to it, so keep it and await it.
    const rendered = renderRouter(
      { _layout: RootLayout, index: Home, '(onboarding)/charter': Charter },
      { initialUrl: '/charter' },
    );
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'Before you start' })).toBeOnTheScreen();
    expect(screen.getByText('Fixture charter v1')).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/charter');
    await fireEvent.press(
      screen.getByRole('checkbox', { name: 'I accept the terms and conditions' }),
    );
    await fireEvent.press(screen.getByRole('checkbox', { name: "I'm 18 or older" }));
    await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(rendered.getPathname()).toBe('/'));
    // And it stays there: the gate, run again, no longer sends the member back to M06. renderRouter turns on
    // Jest's fake timers (expo/expo#46864), so time is advanced, not waited.
    await act(async () => {
      await jest.advanceTimersByTimeAsync(100);
    });
    expect(rendered.getPathname()).toBe('/');
    expect(screen.queryByRole('header', { name: 'Before you start' })).toBeNull();
  });
});
