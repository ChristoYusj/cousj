// AppTabs on Android, and anywhere without its own file (ADR 0011; 05 §3.3, 07 §5.7 and §5.12, S0-62):
// expo-router's JS tabs with Paper's BottomNavigation.Bar as the bar, the Material navigation bar of 07
// §5.12: 80 dp, the 64 × 32 indicator in secondaryContainer with the filled glyph in onSecondaryContainer,
// outline glyphs and labels in onSurfaceVariant, the tonal elevation.level2 with no shadow, labels always
// shown and capped at 1.5×. Paper's own Badge sets its number at 8 sp, so getBadge is left out and the red
// CountBadge (16 dp, the chip role) is drawn in the icon; the tab says its count, so the badge is silent.
// Deleting AppTabs.ios.tsx makes this bar the iPhone's too.
import { Tabs } from 'expo-router/js-tabs';
import { CommonActions } from 'expo-router/react-navigation';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { BottomNavigation } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { CountBadge } from './CountBadge';
import {
  TABS,
  tabAccessibilityLabel,
  tabCount,
  tabSpec,
  tabTestID,
  type AppTabsProps,
  type TabSpec,
} from './tab-spec';

/** The labels' text-size cap (07 §3.3: the tab labels stop at 1.5×). */
export const TAB_LABEL_CAP = 1.5;

function TabIcon({ tab, focused, count }: { tab: TabSpec; focused: boolean; count: number }) {
  const theme = useAppTheme();
  return (
    <View>
      <AppIcon
        name={tab.icon}
        selected={focused}
        color={focused ? 'onSecondaryContainer' : 'onSurfaceVariant'}
      />
      <View style={{ position: 'absolute', top: -theme.space['1'], start: theme.space['3'] }}>
        <CountBadge count={count} testID={`${tabTestID(tab)}.badge`} />
      </View>
    </View>
  );
}

export function AppTabs({ counts }: AppTabsProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={({ navigation, state, insets }) => (
        <BottomNavigation.Bar
          navigationState={state}
          safeAreaInsets={insets}
          labeled
          labelMaxFontSizeMultiplier={TAB_LABEL_CAP}
          style={{ backgroundColor: theme.colors.elevation.level2 }}
          activeIndicatorStyle={{ backgroundColor: theme.colors.secondaryContainer }}
          inactiveColor={theme.colors.onSurfaceVariant}
          getLabelText={({ route }) => t(tabSpec(route.name).label)}
          getAccessibilityLabel={({ route }) => {
            const tab = tabSpec(route.name);
            return tabAccessibilityLabel(tab, tabCount(tab.name, counts), t);
          }}
          getTestID={({ route }) => tabTestID(tabSpec(route.name))}
          renderIcon={({ route, focused }) => {
            const tab = tabSpec(route.name);
            return <TabIcon tab={tab} focused={focused} count={tabCount(tab.name, counts)} />;
          }}
          onTabPress={(press) => {
            const { route } = press;
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (event.defaultPrevented) {
              press.preventDefault();
            } else {
              navigation.dispatch({
                ...CommonActions.navigate(route.name, route.params),
                target: state.key,
              });
            }
          }}
        />
      )}
    >
      {TABS.map((tab) => (
        <Tabs.Screen key={tab.name} name={tab.name} />
      ))}
    </Tabs>
  );
}
