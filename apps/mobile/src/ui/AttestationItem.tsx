// AttestationItem (07 §5.2, S0-68): a statement the member confirms ("I am 18 or older"), as Paper's
// Checkbox.Item: a full-width row of at least 56 dp (layout.listRowOneLine) with the statement as its label
// and the box at the end, unchecked by default. mode="android" on both phones, because Paper's iOS checkbox
// draws its tick at opacity 0 while unchecked, so the iPhone would show no box. The label grows with the OS
// text size with no cap (Paper caps it at 1.5; src/ui/OVERRIDES.md). The screen keeps its primary button
// disabled until every required item is checked. `dense` is the first-run pages' row (05 M06 and M08,
// S0-78, S0-79), as their boards draw it: the box first, then the label, in a row of 36 dp with no padding
// above and below, so two rows sit close together, and a hitSlop that keeps the touch area at 48 dp.
import { tokens } from '@cousj/design-tokens';
import { Checkbox } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { NO_CAP } from './state';

export interface AttestationItemProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** The 36 dp row of the first-run pages, its touch area kept at 48 dp by a hitSlop. */
  dense?: boolean;
  testID?: string;
}

export function AttestationItem({
  label,
  checked,
  onChange,
  disabled = false,
  dense = false,
  testID = 'attestation-item',
}: AttestationItemProps) {
  const theme = useAppTheme();
  // 36 dp: the tokens have no size for this row, so it is written on the 4 dp grid (32 + 4), which is
  // also the height of Paper's tick box.
  const denseHeight = theme.space['7'] + theme.space['1'];
  const slop = (theme.size.touchMin - denseHeight) / 2;
  return (
    <Checkbox.Item
      mode="android"
      label={label}
      status={checked ? 'checked' : 'unchecked'}
      onPress={() => onChange(!checked)}
      disabled={disabled}
      labelMaxFontSizeMultiplier={NO_CAP}
      // Paper aligns a leading box's label to the right; ours follows the reading direction.
      labelStyle={[{ textAlign: 'auto' }, dense && { marginStart: theme.space['1'] }]}
      position={dense ? 'leading' : 'trailing'}
      hitSlop={dense ? { top: slop, bottom: slop } : undefined}
      style={[
        {
          minHeight: tokens.layout.listRowOneLine,
          minWidth: theme.size.touchMin,
          paddingHorizontal: theme.space['4'],
        },
        // 20 dp at the sides puts the drawn box near the pages' 24 dp margin (Paper pads it by 6).
        dense && {
          minHeight: denseHeight,
          paddingVertical: 0,
          paddingHorizontal: theme.space['5'],
        },
      ]}
      testID={testID}
    />
  );
}
