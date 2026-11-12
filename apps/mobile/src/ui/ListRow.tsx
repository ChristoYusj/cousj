// ListRow (05 §4.6): a whole-row press target whose one accessible name is its visible text, the title and
// then the supporting line (WCAG 2.5.3), so the caller cannot name it otherwise. 56 dp with one line and 72
// with two (Material 3's one- and two-line list items), a leading node the screen reader skips (an icon tile,
// an avatar), the texts that wrap and are never cut, and a chevron at the end. Press feedback is Paper's
// ripple (07 §3.8).
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppText } from './AppText';
import { withAlpha } from './colour';

/** Material 3's list-item heights; no token holds them (src/ui/OVERRIDES.md, the B05b part 4 record). */
const ONE_LINE = 56;
const TWO_LINES = 72;
const RIPPLE = 0.12; // 07 §3.8

export interface ListRowProps {
  title: string;
  supporting?: string;
  /** Decorative beside the title: an IconTile in its row size, or an Avatar. */
  leading?: ReactNode;
  onPress: () => void;
  accessibilityHint?: string;
  disabled?: boolean;
  testID?: string;
}

export function ListRow({
  title,
  supporting,
  leading,
  onPress,
  accessibilityHint,
  disabled = false,
  testID = 'list-row',
}: ListRowProps) {
  const theme = useAppTheme();
  const ink = disabled ? theme.colors.onSurfaceDisabled : theme.colors.onSurface;
  const hidden = {
    accessible: false,
    accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants',
  } as const;
  return (
    <TouchableRipple
      onPress={onPress}
      disabled={disabled}
      rippleColor={withAlpha(theme.colors.onSurface, RIPPLE)}
      accessibilityRole="button"
      accessibilityLabel={supporting === undefined ? title : `${title}, ${supporting}`}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      testID={testID}
      style={{
        minHeight: supporting === undefined ? ONE_LINE : TWO_LINES,
        minWidth: theme.size.touchMin,
        justifyContent: 'center',
        paddingVertical: theme.space['2'],
        paddingStart: theme.space['4'],
        paddingEnd: theme.space['4'],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['4'] }}>
        {leading === undefined ? null : <View {...hidden}>{leading}</View>}
        <View style={{ flex: 1 }}>
          <AppText role="body" style={{ color: ink }}>
            {title}
          </AppText>
          {supporting === undefined ? null : (
            <AppText
              role="secondary"
              style={{
                color: disabled ? theme.colors.onSurfaceDisabled : theme.colors.onSurfaceVariant,
              }}
            >
              {supporting}
            </AppText>
          )}
        </View>
        <AppIcon name="chevron.next" />
      </View>
    </TouchableRipple>
  );
}
