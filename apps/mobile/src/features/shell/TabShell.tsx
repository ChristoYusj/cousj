// A tab screen's shell (B25): its title for the tab's stack, and 07 §5.11's empty line where the screen has
// one. The empty state's actions open screens of later steps (M22 "Where to?", M16 publish), so no action
// is drawn until they exist (a dead link is not allowed, 07 §5.11). The scroll view is what lets iOS's
// large title collapse.
import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';
import { EmptyState, type TabIcon } from '../../ui';
import { useAppTheme } from '../../theme/theme';

export interface TabShellProps {
  title: string;
  testID: string;
  /** The empty line, already translated, with the tab's glyph in its tile. */
  empty?: { icon: TabIcon; text: string };
}

export function TabShell({ title, testID, empty }: TabShellProps) {
  const theme = useAppTheme();
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        testID={testID}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: theme.space['4'] }}
      >
        {empty === undefined ? null : <EmptyState icon={empty.icon} text={empty.text} />}
      </ScrollView>
    </>
  );
}
