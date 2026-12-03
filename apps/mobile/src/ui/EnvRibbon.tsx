// EnvRibbon (05 §4.7; 07 §5.9 UI-9, §9.2, DR-14; S0-4): the full-width bar under the status bar of every build
// whose APP_ENV is not production, part of the layout and never over content: "STAGING · fictitious data" in
// labelMedium (the chip role: 07's labelMedium on both phones), inverseOnSurface on inverseSurface through the
// tokens envRibbon and onEnvRibbon. Its height is envRibbonHeight (24 dp) as a minimum, so at 200 % text it
// grows and nothing is cut. It is one element for the screen reader, named "Staging build, fictitious data";
// the layout that mounts it first on every screen makes it read first (07 §9.2). A production build renders
// nothing. The name comes from the build's key (`envRibbon.name.*`) or, later, from app.environment_label
// (`label`; empty by default, so an empty label keeps the build's name).
import { tokens } from '@cousj/design-tokens';
import { tk } from '@cousj/i18n';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { AppEnv } from '../lib/env';
import { useAppTheme } from '../theme/theme';
import { AppText } from './AppText';

/** The name on the bar and the name said, per non-production build (decisions log, B24 part P2). */
const NAME: Record<Exclude<AppEnv, 'production'>, { shown: string; said: string }> = {
  development: {
    shown: tk('envRibbon.name.development'),
    said: tk('envRibbon.name.development.a11y'),
  },
  e2e: { shown: tk('envRibbon.name.e2e'), said: tk('envRibbon.name.e2e.a11y') },
  staging: { shown: tk('envRibbon.name.staging'), said: tk('envRibbon.name.staging.a11y') },
};

export interface EnvRibbonProps {
  /** The build profile (05 §18), from app.config.ts' `extra`. */
  appEnv: AppEnv;
  /** app.environment_label (01 §6.1 C4), once it is wired; empty or absent keeps the build's name. */
  label?: string;
  testID?: string;
}

export function EnvRibbon({ appEnv, label, testID = 'envRibbon' }: EnvRibbonProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  if (appEnv === 'production') return null;
  const custom = label?.trim() ?? '';
  const shown = custom === '' ? t(NAME[appEnv].shown) : custom;
  const said = custom === '' ? t(NAME[appEnv].said) : custom;
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={t('envRibbon.a11y', { name: said })}
      style={{
        alignSelf: 'stretch',
        justifyContent: 'center',
        // A minimum, never a height: the bar grows with the text (07 §3.3).
        minHeight: tokens.layout.envRibbonHeight,
        paddingHorizontal: theme.space['4'],
        paddingVertical: theme.space['1'],
        backgroundColor: theme.colors.envRibbon,
      }}
    >
      <AppText role="chip" style={{ color: theme.colors.onEnvRibbon, textAlign: 'center' }}>
        {t('envRibbon.text', { name: shown })}
      </AppText>
    </View>
  );
}
