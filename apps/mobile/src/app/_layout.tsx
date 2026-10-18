// The root layout (05 §3): the i18n provider and one stack, with no header (each screen draws its own
// title). The boot flow, the auth gate and the tabs come with their steps.
import { Stack } from 'expo-router';
import { I18nextProvider } from 'react-i18next';
import { appI18n } from '../lib/i18n';

export default function RootLayout() {
  return (
    <I18nextProvider i18n={appI18n}>
      <Stack screenOptions={{ headerShown: false }} />
    </I18nextProvider>
  );
}
