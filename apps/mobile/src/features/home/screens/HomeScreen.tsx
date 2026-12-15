// M11 Home at rest (05 §3.3, M11; S0-31, S0-84, S0-85; B25 the shell, B30 the card): no top bar and no title. The
// "Where to?" card sits at the bottom, attached above the tab bar: Where to? opens M22 ('/find'), Offer a ride the
// publish flow ('/publish', which sends a member who has not attested to M08 itself). Notes as built: the map
// behind the card comes with B14b, the bell with the inbox (B25), and the next ride and the attention line (S0-86,
// S0-87) with get_home, which no migration has yet.
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';
import { WhereToCard } from '../../../ui';

export function HomeScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  return (
    <View
      testID="home"
      style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.background }}
    >
      <WhereToCard onWhereTo={() => router.push('/find')} onOffer={() => router.push('/publish')} />
    </View>
  );
}
