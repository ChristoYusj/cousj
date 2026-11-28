// The early renderRouter test of research 13 (BUILD-STEPS B04): expo-router's SDK 57 helper renders
// the real route files.
import { type Theme, useTheme } from 'expo-router';
import { Text } from 'react-native';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import About from '../app/(app)/settings/about';
import RootLayout from '../app/_layout';
import SignedOut from '../app/auth/signed-out';
import Index from '../app/index';
import { cousjTheme, useAppTheme, type AppTheme } from '../theme/theme';

jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

// The build's values as the root layout reads them at boot (B08b): good, unless a test says otherwise.
let mockBuildEnv: { ok: boolean } = { ok: true };
jest.mock('../lib/build-env', () => ({ readBuildEnv: () => mockBuildEnv }));
beforeEach(() => {
  mockBuildEnv = { ok: true };
});

describe('the routes (05 §3.2)', () => {
  it('open on the About stub until the boot flow exists', async () => {
    // Research 13's trap: in SDK 57, renderRouter returns React Native Testing Library 14's render
    // promise with expo-router's helpers (getPathname) attached to it, so keep it and await it.
    const rendered = renderRouter(
      { _layout: RootLayout, index: Index, '(app)/settings/about': About },
      { initialUrl: '/' },
    );
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'About' })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/settings/about');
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

describe("the way back from the test server's logout page (B08b, review round 2)", () => {
  it('/auth/signed-out lands on the sign-in page (M02), never the not-found page', async () => {
    function Welcome() {
      return <Text accessibilityRole="header">M02</Text>;
    }
    const rendered = renderRouter(
      { _layout: RootLayout, 'auth/signed-out': SignedOut, '(auth)/welcome': Welcome },
      { initialUrl: '/auth/signed-out' },
    );
    await Promise.resolve(rendered);
    expect(await screen.findByRole('header', { name: 'M02' })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/welcome');
  });
});

describe('the root layout at boot (M01; getEnv at boot, B08b)', () => {
  it("shows M01's problem state, not the routes, when the build's values are bad, and never a value", async () => {
    mockBuildEnv = { ok: false };
    await Promise.resolve(
      renderRouter(
        { _layout: RootLayout, index: Index, '(app)/settings/about': About },
        { initialUrl: '/' },
      ),
    );
    expect(await screen.findByText("We can't reach CoUSJ right now.")).toBeOnTheScreen();
    expect(screen.queryByRole('header', { name: 'About' })).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(JSON.stringify(screen.toJSON())).not.toMatch(/EXPO_PUBLIC|sb_publishable|https?:/);
  });
});
