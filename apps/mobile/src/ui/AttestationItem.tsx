// AttestationItem (07 §5.2, S0-68): a statement the member confirms ("I am 18 or older"), as Paper's
// Checkbox.Item: a full-width row of at least 56 dp (layout.listRowOneLine) with the statement as its label
// and the box at the end, unchecked by default. mode="android" on both phones, because Paper's iOS checkbox
// draws its tick at opacity 0 while unchecked, so the iPhone would show no box. The label grows with the OS
// text size with no cap (Paper caps it at 1.5; src/ui/OVERRIDES.md). The screen keeps its primary button
// disabled until every required item is checked.
import { tokens } from '@cousj/design-tokens';
import { Checkbox } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';

/** React Native's "no cap" for maxFontSizeMultiplier. */
const NO_CAP = 0;

export interface AttestationItemProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  testID?: string;
}

export function AttestationItem({
  label,
  checked,
  onChange,
  disabled = false,
  testID = 'attestation-item',
}: AttestationItemProps) {
  const theme = useAppTheme();
  return (
    <Checkbox.Item
      mode="android"
      label={label}
      status={checked ? 'checked' : 'unchecked'}
      onPress={() => onChange(!checked)}
      disabled={disabled}
      labelMaxFontSizeMultiplier={NO_CAP}
      labelStyle={{ textAlign: 'auto' }}
      style={{
        minHeight: tokens.layout.listRowOneLine,
        minWidth: theme.size.touchMin,
        paddingHorizontal: theme.space['4'],
      }}
      testID={testID}
    />
  );
}
