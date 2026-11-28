// AppTabs on iOS (ADR 0011; 05 §3.3, 07 §5.7 and §5.12, S0-62): expo-router's NativeTabs, the only way to
// draw iOS 26's floating Liquid Glass tab bar in SDK 57 (its entry point is `unstable-`, ADR 0011). The
// active tab is tinted navy (primary); the MDI glyphs of 07 §4 are drawn as images, outline and filled.
// Apple's own badge red (#FF383C) fails with white, so the bar's badgeBackgroundColor is `error`; in
// expo-router 57.0.30 it reaches the normal, focused and selected states alike, so a selected tab keeps it
// with no per-badge colour (the test reads both states). The badge's size and font are the
// system's. The tab is read once, with its count. Same table as Android: TabSpec.
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { NativeTabs } from 'expo-router/unstable-native-tabs';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import {
  TABS,
  badgeText,
  tabAccessibilityLabel,
  tabCount,
  tabGlyphs,
  tabTestID,
  type AppTabsProps,
} from './tab-spec';

export function AppTabs({ counts }: AppTabsProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const red = theme.colors.error;
  return (
    <NativeTabs
      tintColor={theme.colors.primary}
      iconColor={{ default: theme.colors.onSurfaceVariant, selected: theme.colors.primary }}
      badgeBackgroundColor={red}
    >
      {TABS.map((tab) => {
        const count = tabCount(tab.name, counts);
        const badge = badgeText(count, t);
        const glyphs = tabGlyphs(tab);
        return (
          <NativeTabs.Trigger
            key={tab.name}
            name={tab.name}
            testID={tabTestID(tab)}
            accessibilityLabel={tabAccessibilityLabel(tab, count, t)}
          >
            <NativeTabs.Trigger.Label>{t(tab.label)}</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon
              src={{
                default: (
                  <NativeTabs.Trigger.VectorIcon
                    family={MaterialCommunityIcons}
                    name={glyphs.outline}
                  />
                ),
                selected: (
                  <NativeTabs.Trigger.VectorIcon
                    family={MaterialCommunityIcons}
                    name={glyphs.filled}
                  />
                ),
              }}
            />
            {badge === undefined ? null : (
              <NativeTabs.Trigger.Badge>{badge}</NativeTabs.Trigger.Badge>
            )}
          </NativeTabs.Trigger>
        );
      })}
    </NativeTabs>
  );
}
