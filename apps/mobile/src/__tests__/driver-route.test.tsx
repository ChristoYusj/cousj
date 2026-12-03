// M08's route (05 §3.2: `(app)/driver.tsx`, moved out of Profile by S0-81; B24): expo-router's SDK 57 helper
// renders the real route file, which re-exports the connected screen, so '/driver' opens "Before you drive",
// and Confirm records the statements, then leaves: back to the page that pushed it, or to the index when
// nothing did. The Supabase client is a fake.
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { router } from 'expo-router';
import Driver from '../app/(app)/driver';
import RootLayout from '../app/_layout';

jest.mock('../lib/supabase', () => ({
  getSupabase: () => ({
    rpc: (name: string) => ({
      abortSignal: () =>
        name === 'attest_driver'
          ? Promise.resolve({
              data: { driver_attested: true, valid_until: '2027-12-03T10:00:00+00:00' },
              error: null,
              status: 200,
            })
          : Promise.reject(new Error(`unexpected ${name}`)),
    }),
  }),
}));

function Home() {
  return null;
}

async function confirmBoth() {
  expect(await screen.findByRole('header', { name: 'Before you drive' })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('checkbox', { name: 'I hold a valid driving licence' }));
  await fireEvent.press(screen.getByRole('checkbox', { name: 'The car I drive is insured' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Confirm' }));
}

describe('the driver route (05 §3.2, M08)', () => {
  it("'/driver' opens M08, and Confirm goes back to the page that pushed it", async () => {
    // Research 13's trap: in SDK 57, renderRouter returns React Native Testing Library 14's render
    // promise with expo-router's helpers (getPathname) attached to it, so keep it and await it.
    const rendered = renderRouter(
      { _layout: RootLayout, index: Home, '(app)/driver': Driver },
      { initialUrl: '/' },
    );
    await Promise.resolve(rendered);
    await act(async () => {
      router.push('/driver');
      await Promise.resolve();
    });
    expect(rendered.getPathname()).toBe('/driver');
    await confirmBoth();
    await waitFor(() => expect(rendered.getPathname()).toBe('/'));
    expect(screen.queryByRole('header', { name: 'Before you drive' })).toBeNull();
  });

  it("'/driver' opened with nothing before it goes to the index after Confirm", async () => {
    const rendered = renderRouter(
      { _layout: RootLayout, index: Home, '(app)/driver': Driver },
      { initialUrl: '/driver' },
    );
    await Promise.resolve(rendered);
    expect(rendered.getPathname()).toBe('/driver');
    await confirmBoth();
    await waitFor(() => expect(rendered.getPathname()).toBe('/'));
  });
});
