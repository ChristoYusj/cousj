// The root layout of a route test that is not about the boot (05 §3, §6.1): the real `_layout.tsx` also mounts
// the boot gate (#179), whose client needs the phone's storage and whose redirect moves a signed-out test away
// from the page it renders. This keeps what the routes draw with (the theme, the app's i18n, one stack with no
// header) and leaves the gate out. A test of the boot uses the real layout (boot-layout.test.tsx).
import { Stack } from 'expo-router';
import { I18nextProvider } from 'react-i18next';
import { appI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';

export function TestRootLayout() {
  return (
    <AppThemeProvider>
      <I18nextProvider i18n={appI18n}>
        <Stack screenOptions={{ headerShown: false }} />
      </I18nextProvider>
    </AppThemeProvider>
  );
}
