// The Profile tab (M15) as its route shows it (05 §2: a route file only re-exports a screen): the large title
// "Profile" for the tab's stack, which the S11-Profile board draws as the top bar. ProfileScreen needs the
// member's `get_my_profile` row, which B26's database part reads; until it is wired there is no profile to
// pass, so the tab shows the first load's skeleton (05 §4.1 S-LOAD) in M15's form (the header, then its seven
// rows, Sign out included) on the board's white page, never an invented name, and no row that opens a screen
// not built yet. B26's database part reads `get_my_profile` here and passes the row to ProfileScreen.
import { tokens } from '@cousj/design-tokens';
import { Stack } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../../../theme/theme';
import { Skeleton } from '../../../ui';

export function ProfileTab() {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const title = t('profile.title');
  return (
    <>
      <Stack.Screen options={{ title }} />
      <View
        testID="profile.loading"
        style={{
          flexGrow: 1,
          padding: tokens.layout.gutter,
          backgroundColor: theme.colors.surface,
        }}
      >
        <Skeleton screen={title} rows={7} layout="profile" testID="profile.skeleton" />
      </View>
    </>
  );
}
