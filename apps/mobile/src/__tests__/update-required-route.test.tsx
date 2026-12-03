// M10's route file (05 §3.2: "`update-required.tsx` | M10 Update required / maintenance | card | Core"):
// it re-exports the boot feature's UpdateRequiredRoute (05 §2: route files hold no logic). Rendered at
// /update-required by expo-router's renderRouter in a TEST layout (the root layout's theme and i18n, then
// BootProvider with a fake client and a Slot), never the real _layout.tsx, whose boot hook-up is its own step.
import { Slot } from 'expo-router';
import { renderRouter, screen } from 'expo-router/testing-library';
import { I18nextProvider } from 'react-i18next';
import UpdateRequired from '../app/update-required';
import { BootProvider, UpdateRequiredRoute } from '../features/boot';
import {
  accountRow,
  config,
  fakeBootClient,
  memoryStore,
  online,
  present,
} from '../features/boot/__tests__/boot-fakes';
import { appI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual<object>('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('../lib/buildInfo', () => ({
  getBuildInfo: () => ({ version: '1.0.0', build: '7', commit: 'abc1234', environment: 'test' }),
}));

describe('the update-required route (05 §3.2, M10; B24)', () => {
  it("is the boot feature's UpdateRequiredRoute", () => {
    expect(UpdateRequired).toBe(UpdateRequiredRoute);
  });

  it('shows M10 at /update-required when the build is below the minimum', async () => {
    const fake = fakeBootClient(
      present,
      online(accountRow(), config({ 'app.min_version': { android: '2.0.0', ios: '2.0.0' } })),
    );
    const { store } = memoryStore();
    function TestLayout() {
      return (
        <AppThemeProvider>
          <I18nextProvider i18n={appI18n}>
            <BootProvider client={fake.client} cache={store}>
              <Slot />
            </BootProvider>
          </I18nextProvider>
        </AppThemeProvider>
      );
    }
    const rendered = renderRouter(
      { _layout: TestLayout, 'update-required': UpdateRequired },
      { initialUrl: '/update-required' },
    );
    // SDK 57: keep renderRouter's promise and await it (router.test.tsx).
    await Promise.resolve(rendered);
    expect(await screen.findByText('Update CoUSJ to continue.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Update' })).toBeOnTheScreen();
    expect(rendered.getPathname()).toBe('/update-required');
  });
});
