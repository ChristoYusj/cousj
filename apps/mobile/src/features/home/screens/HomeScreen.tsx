// M11 Home (05 §3.3, M11; S0-31, S0-84 to S0-88; B25 the shell, B30 the card and its read): no top bar and no
// title. The "Where to?" card sits at the bottom, attached above the tab bar. On top of its field: the attention
// line when something waits (S0-87), then the next ride within 7 days (S0-86), both from get_home; while it loads,
// or if it fails, the card at rest, which needs no read. Where to? opens M22 ('/find'), Offer a ride the publish
// flow ('/publish', which sends a member who has not attested to M08 itself). Notes as built: the map behind the
// card comes with B14b, the bell with the inbox (B25), the next ride's skeleton, offline strip and trip-day line
// with S0-88's states and B38.
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';
import { WhereToCard } from '../../../ui';
import { AttentionLine, type AttentionKind } from '../components/AttentionLine';
import { NextRide } from '../components/NextRide';
import { useHome } from '../home-queries';

const ATTENTION_HREF = {
  requests: '/requests',
  invites: '/requests',
  tripChanges: '/trips',
} as const satisfies Record<AttentionKind, string>;

export interface HomeScreenProps {
  /** The clock, for "Today" and "Tomorrow"; the current time when left out. */
  now?: Date;
}

export function HomeScreen({ now: fixed }: HomeScreenProps = {}) {
  const theme = useAppTheme();
  const router = useRouter();
  const query = useHome();
  const [now] = useState(() => fixed ?? new Date());
  const home = query.status === 'ready' ? query.home : null;
  const next = home?.next ?? null;
  return (
    <View
      testID="home"
      style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.background }}
    >
      <WhereToCard onWhereTo={() => router.push('/find')} onOffer={() => router.push('/publish')}>
        {home === null ? null : (
          <AttentionLine
            attention={home.attention}
            onOpen={(kind) => router.push(ATTENTION_HREF[kind])}
          />
        )}
        {next === null ? null : (
          <NextRide
            next={next}
            now={now}
            onOpen={() =>
              router.push({ pathname: '/trip/[tripId]', params: { tripId: next.tripId } })
            }
            onDriver={() =>
              router.push({
                pathname: '/trip/[tripId]',
                params: { tripId: next.tripId, show: 'driver' },
              })
            }
          />
        )}
      </WhereToCard>
    </View>
  );
}
