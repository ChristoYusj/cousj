// The headline of a first-run page (05 §4.11, S0-78): `font.brand.headline`, 28/36 at weight 800, navy, a
// header for the screen reader. Drawn in the phone's own face until the brand font is bundled (decisions
// log, B24). It grows with the OS text size.
import { tokens } from '@cousj/design-tokens';
import { Text } from 'react-native';
import { useAppTheme } from '../../../theme/theme';

export function PageHeadline({ text }: { text: string }) {
  const theme = useAppTheme();
  return (
    <Text
      accessibilityRole="header"
      style={{ ...tokens.font.brand.headline, color: theme.colors.primary, textAlign: 'auto' }}
    >
      {text}
    </Text>
  );
}
