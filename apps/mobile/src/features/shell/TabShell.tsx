// A tab screen's shell (B25): its title for the tab's stack, and 07 §5.11's empty line where the screen has
// one (Chats: 05 M14, S0-119). The empty state's actions open screens of later steps (M22 "Where to?",
// B30; M16 publish, B28), so no action is drawn until they exist (a dead link is not allowed, 07 §5.11).
// As the M12 and M14 boards draw it, the empty state sits high, 60 dp under the title bar (48 + 12), not
// centred, on the board's page colour: the grey `background` (Trips, Requests) or the white `surface`
// (Chats, Profile). The scroll view is what lets iOS's large title collapse. Test IDs follow 05 §4.8.
import { Stack } from 'expo-router';
import { ScrollView } from 'react-native';
import { EmptyState, type TabIcon } from '../../ui';
import { useAppTheme } from '../../theme/theme';

export interface TabShellProps {
  /** The screen's name in 05 §4.8's test IDs: `trips`, `trips.empty`. */
  screen: string;
  title: string;
  /** The page colour the screen's board draws. */
  page: 'background' | 'surface';
  /** The empty line, already translated, with the tab's glyph in its tile. */
  empty?: { icon: TabIcon; text: string };
}

export function TabShell({ screen, title, page, empty }: TabShellProps) {
  const theme = useAppTheme();
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        testID={screen}
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: theme.colors[page] }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: theme.space['9'] + theme.space['3'],
          paddingHorizontal: theme.space['4'],
          paddingBottom: theme.space['4'],
        }}
      >
        {empty === undefined ? null : (
          <EmptyState icon={empty.icon} text={empty.text} testID={`${screen}.empty`} />
        )}
      </ScrollView>
    </>
  );
}
