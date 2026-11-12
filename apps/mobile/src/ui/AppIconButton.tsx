// AppIconButton (07 §5.1, §4): Paper's IconButton, a 24 dp glyph by its semantic name in a 48 dp round
// container (Paper's is 40 dp with a 6 dp margin; src/ui/OVERRIDES.md). An icon alone needs an accessible
// name, so the type requires it. `outlined` is the white button with a 1 dp outlineVariant edge, as the
// route card's swap button is drawn (07 §5.2, S0-68). The emergency button is the back button's shape and
// comes with trip day (X5).
import { icons, type AppIconName } from '@cousj/design-tokens/icons';
import { IconButton } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import type { IconColour } from './AppIcon';

export interface AppIconButtonProps {
  icon: AppIconName;
  /** What the button does, read aloud: the icon has no text beside it. */
  accessibilityLabel: string;
  onPress: () => void;
  color?: IconColour;
  outlined?: boolean;
  disabled?: boolean;
  testID?: string;
}

export function AppIconButton({
  icon,
  accessibilityLabel,
  onPress,
  color = 'onSurfaceVariant',
  outlined = false,
  disabled = false,
  testID = 'app-icon-button',
}: AppIconButtonProps) {
  const theme = useAppTheme();
  const size = theme.size.touchMin;
  return (
    <IconButton
      icon={icons[icon].mdi ?? ''}
      size={theme.size.iconMd}
      iconColor={disabled ? theme.colors.onSurfaceDisabled : theme.colors[color]}
      containerColor={outlined ? theme.colors.surface : undefined}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      disabled={disabled}
      testID={testID}
      // The pressable itself is 48 × 48, on both platforms (Paper sizes only its Surface).
      contentStyle={{ width: size, height: size }}
      style={{
        width: size,
        height: size,
        margin: 0,
        borderRadius: theme.radius.full,
        borderWidth: outlined ? 1 : 0,
        borderColor: theme.colors.outlineVariant,
      }}
    />
  );
}
