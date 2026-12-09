// The root layout (05 §3, §3.1): the theme (07 §11.1), the i18n provider, the boot gate and one stack, with no
// header (each screen draws its own title). BootProvider makes the app's client (getSupabase()) in its own
// effect, so its onAuthStateChange listener is on before auth-js's initialize() ends (review R4-1);
// BootRedirect sends each boot state to its route. The tabs are (app)/(tabs) (B25); the link listeners come
// with their step.
import { Stack } from 'expo-router';
import { I18nextProvider } from 'react-i18next';
import { BootProvider, BootRedirect } from '../features/boot';
import { appI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <I18nextProvider i18n={appI18n}>
        <BootProvider>
          <BootRedirect />
          <Stack screenOptions={{ headerShown: false }} />
        </BootProvider>
      </I18nextProvider>
    </AppThemeProvider>
  );
}
