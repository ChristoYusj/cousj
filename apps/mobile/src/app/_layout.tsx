// The root layout (05 §3): the theme (07 §11.1), the i18n provider, the sheets' host (ADR 0013: a
// ConfirmSheet is drawn there, inside the theme and the i18n) and one stack, with no header (each screen
// draws its own title). The tabs are (app)/(tabs) (B25); the boot flow and the auth gate come with their
// steps.
import { Stack } from 'expo-router';
import { I18nextProvider } from 'react-i18next';
import { appI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';
import { SheetHost } from '../ui';

export default function RootLayout() {
  return (
    <AppThemeProvider>
      <I18nextProvider i18n={appI18n}>
        <SheetHost>
          <Stack screenOptions={{ headerShown: false }} />
        </SheetHost>
      </I18nextProvider>
    </AppThemeProvider>
  );
}
