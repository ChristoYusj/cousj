// ActionBar (07 §5.1): the bar at the bottom of a screen, with one primary lg button and at most one text
// button under it. This is the form without a map: the white slab of S0-66 (surface, a 1 dp outlineVariant
// line along its top, no shadow), which the student chose for the forms as well on Wed 11 Nov 2026, in
// place of 07's elevation.level2 bar. Its white runs down over the bottom inset (the gesture area or the home
// indicator): 12 + the 56 dp button + 12 + the inset. The map form, pinned under AppBottomSheet, is B27's.
import { tokens } from '@cousj/design-tokens';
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
}

export interface ActionBarProps {
  /** The one main action, drawn as the primary lg button. */
  primary: BarAction;
  /** At most one low-emphasis action, drawn as a text button. */
  text?: BarAction;
  testID?: string;
}

export function ActionBar({ primary, text, testID = 'action-bar' }: ActionBarProps) {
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
      <AppButton size="lg" testID={`${testID}-primary`} {...primary} />
      {text === undefined ? null : (
        <View style={{ alignSelf: 'center' }}>
          <AppButton variant="text" testID={`${testID}-text`} {...text} />
        </View>
      )}
    </View>
  );
}
