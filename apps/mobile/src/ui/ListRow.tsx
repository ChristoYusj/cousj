// ListRow (05 §4.6): a whole-row press target whose one accessible name is its visible text, the title and
// then the supporting line (WCAG 2.5.3), so the caller cannot name it otherwise. 56 dp with one line and 72
// with two (layout.listRowOneLine and layout.listRowTwoLine, 07 §3.4), a leading node the screen reader
// skips (an icon tile, an avatar), a title that wraps to two lines and then ends in an ellipsis (07 §3.3:
// names and place labels; the full value stays in the name), and a chevron at the end. Press feedback is
// Paper's ripple (07 §3.8); disabled draws the whole content, the leading node and the chevron with it, at
// 38 % (07 §3.8), as Card does.
import { tokens } from '@cousj/design-tokens';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppText } from './AppText';
import { withAlpha } from './colour';
import { DISABLED, RIPPLE, hiddenFromAccessibility } from './state';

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
        minHeight:
          supporting === undefined ? tokens.layout.listRowOneLine : tokens.layout.listRowTwoLine,
        minWidth: theme.size.touchMin,
        justifyContent: 'center',
        paddingVertical: theme.space['2'],
        paddingStart: theme.space['4'],
        paddingEnd: theme.space['4'],
      }}
    >
      <View
        testID={`${testID}-content`}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space['4'],
          opacity: disabled ? DISABLED : 1,
        }}
      >
        {leading === undefined ? null : <View {...hiddenFromAccessibility}>{leading}</View>}
        <View style={{ flex: 1 }}>
          <AppText role="body" numberOfLines={2} style={{ color: theme.colors.onSurface }}>
            {title}
          </AppText>
          {supporting === undefined ? null : (
            <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
              {supporting}
            </AppText>
          )}
        </View>
        <AppIcon name="chevron.next" />
      </View>
    </TouchableRipple>
  );
}
