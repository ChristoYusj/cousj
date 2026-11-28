// The early renderRouter test of research 13 (BUILD-STEPS B04): expo-router's SDK 57 helper renders
// the real route files.
import { type Theme, useTheme } from 'expo-router';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import TabsLayout from '../app/(app)/(tabs)/_layout';
import Chats from '../app/(app)/(tabs)/chats';
import ChatsLayout from '../app/(app)/(tabs)/chats/_layout';
import Home from '../app/(app)/(tabs)/index';
import Profile from '../app/(app)/(tabs)/profile';
import ProfileLayout from '../app/(app)/(tabs)/profile/_layout';
import Requests from '../app/(app)/(tabs)/requests';
import RequestsLayout from '../app/(app)/(tabs)/requests/_layout';
import Trips from '../app/(app)/(tabs)/trips';
import TripsLayout from '../app/(app)/(tabs)/trips/_layout';
import About from '../app/(app)/settings/about';
import NotFound from '../app/+not-found';
import RootLayout from '../app/_layout';
import { fakeBootClient, online, present } from '../features/boot/__tests__/boot-fakes';
import { cousjTheme, useAppTheme, type AppTheme } from '../theme/theme';

// The not-found route loads the boot barrel, whose gate reaches AsyncStorage (the account_state_cache and the
// session store): its own Jest stand-in, as the storage suites use (its native module is absent under Jest).
jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));
// The root layout's boot gate makes the app's client (05 §3.1): here the boot fakes' client of an active
// member, so the gate keeps every path these tests open (boot-layout.test.tsx checks the gate itself).
jest.mock('../lib/supabase', () => ({
  ...jest.requireActual<object>('../lib/supabase'),
  getSupabase: () => mockBoot().client,
}));
const mockBoot = () => fakeBootClient(present, online());

/** The real route files of 05 §3.2 built so far (B25: the tabs, each titled tab in its own stack). */
const ROUTES = {
  _layout: RootLayout,
  '(app)/(tabs)/_layout': TabsLayout,
  '(app)/(tabs)/index': Home,
  '(app)/(tabs)/trips/_layout': TripsLayout,
  '(app)/(tabs)/trips/index': Trips,
  '(app)/(tabs)/requests/_layout': RequestsLayout,
  '(app)/(tabs)/requests/index': Requests,
  '(app)/(tabs)/chats/_layout': ChatsLayout,
  '(app)/(tabs)/chats/index': Chats,
  '(app)/(tabs)/profile/_layout': ProfileLayout,
  '(app)/(tabs)/profile/index': Profile,
  '(app)/settings/about': About,
};

describe('the routes (05 §3.2)', () => {
  it('open on the Home tab until the boot flow exists (B25; was the About stub)', async () => {
    // Research 13's trap: in SDK 57, renderRouter returns React Native Testing Library 14's render
    // promise with expo-router's helpers (getPathname) attached to it, so keep it and await it.
    const rendered = renderRouter(ROUTES, { initialUrl: '/' });
    await Promise.resolve(rendered);
    expect(await screen.findByTestId('home-screen')).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/');
  });

  it('still reach the About stub', async () => {
    const rendered = renderRouter(ROUTES, { initialUrl: '/settings/about' });
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'About' })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/settings/about');
  });

  // 07 §5.11's lines; their actions open screens of later steps (M22, M16), so the shells show none yet.
  it.each([
    ['/trips', 'No trips in the next 7 days.'],
    ['/requests', 'No requests. Requests you send and invites you receive appear here.'],
    ['/chats', 'No chats yet. A chat opens when a ride is booked.'],
  ])('show the empty line of %s', async (path, line) => {
    const rendered = renderRouter(ROUTES, { initialUrl: path });
    await Promise.resolve(rendered);
    expect(await screen.findByText(line)).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe(path);
  });

  it('open the Profile shell', async () => {
    const rendered = renderRouter(ROUTES, { initialUrl: '/profile' });
    await Promise.resolve(rendered);
    expect(await screen.findByTestId('profile-screen')).toBeOnTheScreen();
  });
});

describe('the not-found route (05 §3.2, M68; B24)', () => {
  it('shows M68 for a path no route file has, and "Go to Home" goes to the index', async () => {
    function Home() {
      return null;
    }
    const rendered = renderRouter(
      { _layout: RootLayout, index: Home, '+not-found': NotFound },
      { initialUrl: '/no-such-page' },
    );
    await Promise.resolve(rendered);
    const home = await screen.findByRole('button', { name: 'Go to Home' });
    expect(rendered.getPathname()).toBe('/no-such-page');
    await fireEvent.press(home);
    await waitFor(() => expect(rendered.getPathname()).toBe('/'));
  });
});

describe('the root layout (07 §11.1; B05b)', () => {
  it('gives every screen cousjTheme and the navigation theme made from it', async () => {
    const seen: { paper?: AppTheme; navigation?: Theme } = {};
    function Probe() {
      seen.paper = useAppTheme();
      seen.navigation = useTheme();
      return null;
    }
    await Promise.resolve(renderRouter({ _layout: RootLayout, index: Probe }, { initialUrl: '/' }));
    await waitFor(() => expect(seen.paper).toBeDefined());
    expect(seen.paper?.colors).toEqual(cousjTheme.colors);
    expect(seen.navigation?.colors.background).toBe(cousjTheme.colors.background);
  });
});
