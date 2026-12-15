// AppSwitch (B29; 05 M16's "Every week", S0-101): one row, the label then Paper's Switch at the end, that a tap
// anywhere on it turns on or off. Assistive tech reads one switch, named by its label, with its checked state;
// Paper's Switch inside it is drawn only (no second control). The row is at least the 48 dp touch target.
import { Pressable, View } from 'react-native';
import { Switch } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { AppText } from './AppText';
import { hiddenFromAccessibility } from './state';

export interface AppSwitchProps {
  label: string;
  value: boolean;
  /** Called with the other value. */
  onChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

export function AppSwitch({
  label,
  value,
  onChange,
  disabled = false,
  testID = 'app-switch',
}: AppSwitchProps) {
  const theme = useAppTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled }}
      disabled={disabled}
      onPress={() => onChange(!value)}
      testID={testID}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.space['3'],
        minHeight: theme.size.touchMin,
        minWidth: theme.size.touchMin,
      }}
    >
      <AppText role="body" style={{ flex: 1, color: theme.colors.onSurface }}>
        {label}
      </AppText>
      <View {...hiddenFromAccessibility} pointerEvents="none">
        <Switch value={value} disabled={disabled} color={theme.colors.primary} />
      </View>
    </Pressable>
  );
}
