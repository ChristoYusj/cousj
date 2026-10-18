// The early renderRouter test of research 13 (BUILD-STEPS B04): expo-router's SDK 57 helper renders
// the real route files.
import { renderRouter, screen } from 'expo-router/testing-library';
import About from '../app/(app)/settings/about';
import RootLayout from '../app/_layout';
import Index from '../app/index';

jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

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
