// The root layout (05 §3): the theme (07 §11.1), the i18n provider and one stack, with no header (each
// screen draws its own title). The boot flow, the auth gate and the tabs come with their steps. The build's
// values are read at its first render, before anything is drawn (M01; B08b): a wrong one stops the app at
// once, and the error names the variable, never its value.
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { getEnv, type AppEnv } from '../lib/env';
import { appI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';

/** This build's values, checked: it throws on a wrong one. */
function readEnv() {
  const extra: Record<string, unknown> = Constants.expoConfig?.extra ?? {};
  return getEnv(extra['appEnv'] as AppEnv);
}

export default function RootLayout() {
  // Once, at the first render and before any child: useState's initialiser.
  useState(readEnv);
  return (
    <AppThemeProvider>
      <I18nextProvider i18n={appI18n}>
        <Stack screenOptions={{ headerShown: false }} />
      </I18nextProvider>
    </AppThemeProvider>
  );
}
