// StatusChip (07 §5.7, S0-69; 05 §4.6): no pill. A trip's or a request's state is its 18 dp icon and its
// word in the state's ink: success teal, neutral onSurfaceVariant, error red, primary navy, warning amber,
// info navy. The word is text, never a button, and the icon beside it is not read. B05 takes the ink, the
// icon and the label; the exhaustive Record<Status, StatusVisual> of 07 §5.7 joins with the status enums
// and @cousj/schemas, which do not exist yet.
import type { AppIconName } from '@cousj/design-tokens/icons';
import { View } from 'react-native';
import { useAppTheme } from '../theme/theme';
import { AppIcon, type IconColour } from './AppIcon';
import { AppText } from './AppText';

/** 07 §5.7's six inks: a container colour of the status table maps to its ink. */
export type StatusInk = 'success' | 'neutral' | 'error' | 'primary' | 'warning' | 'info';

const INK: Record<StatusInk, IconColour> = {
  success: 'success',
  neutral: 'onSurfaceVariant',
  error: 'error',
  primary: 'primary',
  warning: 'warning',
  info: 'info',
};

/** What a status shows: the screen's status table gives it. */
export interface StatusVisual {
  ink: StatusInk;
  icon: AppIconName;
  /** The state's word, already translated. */
  label: string;
}

export type StatusChipProps = StatusVisual & { testID?: string };

export function StatusChip({ ink, icon, label, testID = 'status-chip' }: StatusChipProps) {
  const theme = useAppTheme();
  const colour = INK[ink];
  return (
    <View
      testID={testID}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['1'] }}
    >
      <AppIcon name={icon} size="sm" color={colour} />
      {/* The secondary size, semibold (05 §4.6): sectionTitle's style, read as text, not as a header. */}
      <AppText
        role="sectionTitle"
        accessibilityRole="text"
        style={{ color: theme.colors[colour], flexShrink: 1 }}
      >
        {label}
      </AppText>
    </View>
  );
}
