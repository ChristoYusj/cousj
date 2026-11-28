// ActionBar (07 §5.1): the bar at the bottom of a screen, with one primary lg button and at most one
// low-emphasis action under it, a soft-filled pill (the secondary md button: secondaryContainer fill,
// onSecondaryContainer ink, at least 48 dp high) centred under the primary, as the student chose on Thu 12
// Nov 2026 after the actionbar-pill mockup ("Soft pill"), in place of a text button. This is the form without
// a map: the white slab of S0-66 (surface, a 1 dp outlineVariant line along its top, no shadow), which the
// student chose for the forms as well on Wed 11 Nov 2026, in place of 07's elevation.level2 bar. Its white
// runs down over the bottom inset (the gesture area or the home indicator): 12 + the 56 dp button + 12 + the
// inset. The map form, pinned under AppBottomSheet, is B27's. M29's bar (S0-108, the S8-Accept board) has
// an outlined action at the start, beside the primary, which is a little wider (5 to 7, as drawn).
import { tokens } from '@cousj/design-tokens';
import type { AppIconName } from '@cousj/design-tokens/icons';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/theme';
import { AppButton } from './AppButton';

export interface BarAction {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
  icon?: AppIconName;
}

/**
 * The main action, the bar's one lg button: an icon beside its label, and the outlined `tertiary` look
 * where a board draws it (M26's "Withdraw request", S6-Detail · 5; 07 §5.1's dated note of Sat 28 Nov 2026).
 */
export interface PrimaryBarAction extends BarAction {
  icon?: AppIconName;
  variant?: 'primary' | 'tertiary';
}

export interface ActionBarProps {
  /** The one main action, drawn as the primary lg button. */
  primary: PrimaryBarAction;
  /** At most one low-emphasis action, drawn as a soft md pill (the secondary button) under the primary. */
  text?: BarAction;
  /** An outlined action beside the primary, at its start (Decline beside Accept). */
  start?: BarAction;
  testID?: string;
}

export function ActionBar({ primary, text, start, testID = 'action-bar' }: ActionBarProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  return (
    <View
      testID={testID}
      style={{
        backgroundColor: theme.colors.surface,
        borderTopWidth: 1,
        borderTopColor: theme.colors.outlineVariant,
        paddingTop: theme.space['3'],
        paddingBottom: theme.space['3'] + insets.bottom,
        paddingHorizontal: tokens.layout.gutter,
        gap: theme.space['2'],
      }}
    >
      {start === undefined ? (
        <AppButton size="lg" testID={`${testID}-primary`} {...primary} />
      ) : (
        <View testID={`${testID}-row`} style={{ flexDirection: 'row', gap: theme.space['3'] }}>
          <View testID={`${testID}-start-slot`} style={{ flex: 5 }}>
            <AppButton size="lg" variant="tertiary" testID={`${testID}-start`} {...start} />
          </View>
          <View testID={`${testID}-primary-slot`} style={{ flex: 7 }}>
            <AppButton size="lg" testID={`${testID}-primary`} {...primary} />
          </View>
        </View>
      )}
      {text === undefined ? null : (
        <View testID={`${testID}-text-row`} style={{ alignSelf: 'center' }}>
          <AppButton variant="secondary" size="md" testID={`${testID}-text`} {...text} />
        </View>
      )}
    </View>
  );
}
