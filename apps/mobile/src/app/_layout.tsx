// The root layout (05 §3; M01): the theme (07 §11.1), the i18n provider and one stack, with no header (each
// screen draws its own title). At boot it reads the build's values once with the env parser (B08b): a bad
// or missing value shows M01's problem state in place of every route, never a crash and never a value.
// The tabs are (app)/(tabs) (B25); the boot flow and the auth gate come with their steps.
import Constants from 'expo-constants';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { BuildProblemScreen } from '../features/boot';
import { readBuildEnv } from '../lib/build-env';
import { appI18n } from '../lib/i18n';
import { AppThemeProvider } from '../theme/AppThemeProvider';

export default function RootLayout() {
  const [build] = useState(() => readBuildEnv(Constants.expoConfig?.extra));
  return (
    <AppThemeProvider>
      <I18nextProvider i18n={appI18n}>
        {build.ok ? <Stack screenOptions={{ headerShown: false }} /> : <BuildProblemScreen />}
      </I18nextProvider>
    </AppThemeProvider>
  );
}
