// Divider (07 §5.13; B31): Paper's Divider in outlineVariant (the colour Paper's MD3 theme gives it,
// named here from our theme so a theme change cannot move it), decorative, so the screen reader skips it.
import { Divider as PaperDivider } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { hiddenFromAccessibility } from './state';

export interface DividerProps {
  testID?: string;
}

export function Divider({ testID = 'divider' }: DividerProps) {
  const theme = useAppTheme();
  return (
    <PaperDivider
      testID={testID}
      style={{ backgroundColor: theme.colors.outlineVariant }}
      {...hiddenFromAccessibility}
    />
  );
}
