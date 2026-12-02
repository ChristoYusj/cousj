// The restricted route (05 §3.2, M09; B24): the real route file `restricted.tsx` resolves `/restricted` to
// M09. The account state is fictitious.
import { renderRouter, screen } from 'expo-router/testing-library';
import RootLayout from '../app/_layout';
import Restricted from '../app/restricted';

jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: () => ({
      abortSignal: () =>
        Promise.resolve({
          data: {
            status: 'banned',
            suspended_until: null,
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
        }),
    }),
    auth: { signOut: () => Promise.resolve({ error: null }) },
  }),
}));

describe('the restricted route (05 §3.2, M09)', () => {
  it('resolves /restricted to M09', async () => {
    // Research 13's trap: keep renderRouter's promise and await it (router.test.tsx).
    const rendered = renderRouter(
      { _layout: RootLayout, restricted: Restricted },
      { initialUrl: '/restricted' },
    );
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'Account closed' })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/restricted');
  });
});
