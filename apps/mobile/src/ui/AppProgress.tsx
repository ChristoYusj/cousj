// AppProgress (07 §5.10, §5.11 "Loading", §11.3): Paper's ActivityIndicator in primary, indeterminate only.
// It is the small navy spinner of the "Signing you in…" screen (S0-73, the one spinner outside a button),
// 18 dp as the S4-SignIn board draws it. Beside a text it is decorative and hidden from the screen reader;
// alone, it takes a label and is read as a busy progress bar. Paper's spinner animates itself.
import { View } from 'react-native';
import { ActivityIndicator } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { hiddenFromAccessibility } from './state';

export interface AppProgressProps {
  /** Only for a spinner with no text beside it; otherwise the spinner is decorative. */
  accessibilityLabel?: string;
  testID?: string;
}

export function AppProgress({ accessibilityLabel, testID = 'app-progress' }: AppProgressProps) {
  const theme = useAppTheme();
  const size = theme.size.iconSm;
  // Paper's spinner is always an accessible progress bar, so the box around it hides a decorative one.
  const hidden = accessibilityLabel === undefined ? hiddenFromAccessibility : undefined;
  return (
    <View testID={testID} style={{ width: size, height: size }} {...hidden}>
      <ActivityIndicator
        size={size}
        color={theme.colors.primary}
        accessibilityLabel={accessibilityLabel}
      />
    </View>
  );
}
