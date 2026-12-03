// SectionHeader (07 §5.13; B31): a section's title, a string the caller has translated, in the
// sectionTitle role (titleSmall on Android, 07 §3.3) and in onSurfaceVariant, as the S6, S8 and S11 boards
// draw section titles (M12's day headers in TripsList stay navy; 07 §5.13 names no colour), with a 16 dp
// start padding from the space tokens (a logical value, so it follows a right-to-left layout), read by the
// screen reader as a header.
import { useAppTheme } from '../theme/theme';
import { AppText } from './AppText';

export interface SectionHeaderProps {
  /** The translated title. */
  title: string;
  testID?: string;
}

export function SectionHeader({ title, testID = 'section-header' }: SectionHeaderProps) {
  const theme = useAppTheme();
  return (
    <AppText
      role="sectionTitle"
      accessibilityRole="header"
      testID={testID}
      style={{ color: theme.colors.onSurfaceVariant, paddingStart: theme.space['4'] }}
    >
      {title}
    </AppText>
  );
}
