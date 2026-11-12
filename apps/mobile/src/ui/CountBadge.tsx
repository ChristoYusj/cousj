// CountBadge (07 §5.7, §11.3, S0-62; 05 §4.6): Paper's Badge with the number in the chip role and tabular
// figures (Paper sets it at half the badge's size), "9+" at most, nothing at 0. `red` is the tab bar's and
// the bell's badge, error with onError numbers, 16 dp on Android and 18 pt on iOS; `card` the navy tint of a
// card's count (07 §5.5). With a name ("3 new requests") it is read; without one it is hidden, because the
// tab or the bell it sits on reads the count ("Notifications, 3 unread").
import { Platform, type TextStyle } from 'react-native';
import { Badge } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { textStyle } from './AppText';

/** The largest count shown; above it the badge reads "9+" (07 §5.7). */
export const COUNT_MAX = 9;

export interface CountBadgeProps {
  count: number;
  variant?: 'red' | 'card';
  /** The count in words, when nothing around the badge says it. */
  accessibilityLabel?: string;
  testID?: string;
}

export function CountBadge({
  count,
  variant = 'red',
  accessibilityLabel,
  testID = 'count-badge',
}: CountBadgeProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  if (count <= 0) return null;
  const ios = Platform.OS === 'ios';
  // 16 dp on Android (BottomNavigation.Bar's badge) and 18 pt on iOS (S0-62); no token holds the two.
  const size = ios ? theme.size.iconSm : theme.space['4'];
  // The role's typography, but Paper's line height, which centres the number in the badge: the role's
  // own is left out (an explicit undefined would erase Paper's when the styles are flattened).
  const chip: TextStyle = { ...textStyle('chip', ios ? 'ios' : 'android') };
  delete chip.lineHeight;
  const red = variant === 'red';
  const hidden = accessibilityLabel === undefined;
  return (
    <Badge
      size={size}
      testID={testID}
      accessible={!hidden}
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'yes'}
      style={{
        ...chip,
        fontVariant: ['tabular-nums'],
        backgroundColor: red ? theme.colors.error : theme.colors.primaryContainer,
        color: red ? theme.colors.onError : theme.colors.onPrimaryContainer,
      }}
    >
      {count > COUNT_MAX ? t('common.count.overflow', { max: COUNT_MAX }) : String(count)}
    </Badge>
  );
}
