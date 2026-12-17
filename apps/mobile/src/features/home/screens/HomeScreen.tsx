// M11 Home (05 §3.3, M11; S0-31, S0-84 to S0-88; B25 the shell, B30 the card and its read): no top bar and no
// title. The "Where to?" card sits at the bottom, attached above the tab bar. On top of its field: the attention
// line when something waits (S0-87), then the next ride within 7 days (S0-86), both from get_home; while it loads,
// or if it fails, the card at rest, which needs no read. Where to? opens M22 ('/find'), Offer a ride the publish
// flow ('/publish', which sends a member who has not attested to M08 itself). The bell sits at the top end and
// opens the inbox (M43); it reads again when Home regains focus. Notes as built: the map behind the card comes
// with B14b, the next ride's skeleton, offline strip and trip-day line with S0-88's states and B38. Right after
// the first run, Home opens with "How CoUSJ works" up (05 M11 S0-88; B24): Got it alone closes it, the screen
// behind is hidden from the screen reader while it is up, and focus moves to its title once it is open
// (a11y-annotations P9).
import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';
import { MandatorySheet, WhereToCard } from '../../../ui';
import { hiddenFromAccessibility } from '../../../ui/state';
import { AttentionLine, type AttentionKind } from '../components/AttentionLine';
import { HomeBell } from '../components/HomeBell';
import { HowItWorksSheet } from '../components/HowItWorksSheet';
import { NextRide } from '../components/NextRide';
import { useHome, useHomeBell } from '../home-queries';
import { useHowItWorksIntro } from '../how-it-works-intro';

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
  const bell = useHomeBell();
  const intro = useHowItWorksIntro();
  const title = useRef<View>(null);
  const focusTitle = useCallback(() => {
    if (title.current !== null) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, []);
  const home = query.status === 'ready' ? query.home : null;
  const now = fixed ?? (query.status === 'ready' ? query.readAt : new Date());
  const next = home?.next ?? null;
  return (
    <View style={{ flex: 1 }}>
      <View
        testID="home"
        {...(intro.visible ? hiddenFromAccessibility : {})}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.background }}
      >
        <HomeBell count={bell} onOpen={() => router.push('/notifications')} />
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
      <MandatorySheet visible={intro.visible} onOpen={focusTitle} testID="home.howItWorks.sheet">
        <HowItWorksSheet onGotIt={intro.gotIt} titleRef={title} />
      </MandatorySheet>
    </View>
  );
}
