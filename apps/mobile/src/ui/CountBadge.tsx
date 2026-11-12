// CountBadge (07 §5.7, §11.3, S0-62; 05 §4.6): Paper's Badge in the chip role with tabular figures (Paper
// sets its text at half the badge's size). `red` is the tab bar's and the bell's badge: error with onError
// numbers, 16 dp on Android and 18 pt on iOS (size.countBadge), "9+" at most; with a name ("3 new
// requests") it is read, without one it is hidden, because the tab or the bell it sits on reads the count
// ("Notifications, 3 unread"). `card` is a card's count with its words, "3 requests" (07 §5.5's driverTrip
// row), in the navy tint at the badges' height (size.badgeHeight), never capped, and read by its words.
// Both show nothing at 0.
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
  const red = variant === 'red';
  const size = red ? theme.size.countBadge[ios ? 'ios' : 'android'] : theme.size.badgeHeight;
  // The role's typography, but Paper's line height, which centres the number in the badge: the role's
  // own is left out (an explicit undefined would erase Paper's when the styles are flattened).
  const chip: TextStyle = { ...textStyle('chip', ios ? 'ios' : 'android') };
  delete chip.lineHeight;
  const words = red ? undefined : t('common.count.requests', { count });
  const name = accessibilityLabel ?? words;
  const hidden = name === undefined;
  return (
    <Badge
      size={size}
      testID={testID}
      accessible={!hidden}
      accessibilityLabel={name}
      accessibilityElementsHidden={hidden}
      importantForAccessibility={hidden ? 'no-hide-descendants' : 'yes'}
      style={{
        ...chip,
        fontVariant: ['tabular-nums'],
        backgroundColor: red ? theme.colors.error : theme.colors.primaryContainer,
        color: red ? theme.colors.onError : theme.colors.onPrimaryContainer,
        ...(red ? {} : { paddingHorizontal: theme.space['2'] }),
      }}
    >
      {words ??
        (count > COUNT_MAX ? t('common.count.overflow', { max: COUNT_MAX }) : String(count))}
    </Badge>
  );
}
