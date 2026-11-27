// The early renderRouter test of research 13 (BUILD-STEPS B04): expo-router's SDK 57 helper renders
// the real route files.
import { type Theme, useTheme } from 'expo-router';
import { renderRouter, screen, waitFor } from 'expo-router/testing-library';
import About from '../app/(app)/settings/about';
import RootLayout from '../app/_layout';
import Index from '../app/index';
import { cousjTheme, useAppTheme, type AppTheme } from '../theme/theme';

jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));
// The root layout reads the build's values first (B08b; boot-env.test.tsx): a test run has none.
jest.mock('../lib/env', () => ({ getEnv: () => ({}) }));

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
