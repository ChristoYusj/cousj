// M11 Home (05 §3.3, M11; S0-31, S0-84 to S0-88; B25 the shell, B30 the card and its read): no top bar and no
// title. The "Where to?" card sits at the bottom, attached above the tab bar. On top of its field: the attention
// line when something waits (S0-87), then the next ride within 7 days (S0-86), both from get_home; while it loads,
// or if it fails, the card at rest, which needs no read. Where to? opens M22 ('/find'), Offer a ride the publish
// flow ('/publish', which sends a member who has not attested to M08 itself). The bell sits at the top end and
// opens the inbox (M43); it reads again when Home regains focus. The map behind the card shows every active campus
// (B14b, JD2 part 2): a tap on a pin opens M22 with that campus chosen ('/find?campus='); it is left out while the
// points are read or when they cannot be. Notes as built: the camera frames every campus (04 §4.5's last step; the
// pin and position steps, the zoom buttons and "Map unavailable" are owed), the next ride's skeleton, offline strip
// and trip-day line come with S0-88's states and B38. Right after
// the first run, Home opens with "How CoUSJ works" up (05 M11 S0-88; B24): Got it alone closes it, the screen
// behind is hidden from the screen reader while it is up, and focus moves to its title once it is open
// (a11y-annotations P9).
import { useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { CampusesMap } from '../../../map';
import { useAppTheme } from '../../../theme/theme';
import { MandatorySheet, WhereToCard } from '../../../ui';
import { hiddenFromAccessibility } from '../../../ui/state';
import { AttentionLine, type AttentionKind } from '../components/AttentionLine';
import { useCampusPoints } from '../../campuses';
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

// Where the card and the bell cover the map: the camera frames the campuses in the part left free (an estimate; the
// credit line follows the card's measured height). The camera's ViewPadding is physical, not a style: equal on both
// sides, so no right-to-left flip is lost.
// eslint-disable-next-line no-restricted-syntax
const MAP_PADDING = { top: 96, bottom: 320, left: 48, right: 48 } as const;

export interface HomeScreenProps {
  /** The clock, for "Today" and "Tomorrow"; the current time when left out. */
  now?: Date;
}

export function HomeScreen({ now: fixed }: HomeScreenProps = {}) {
  const theme = useAppTheme();
  const router = useRouter();
  const query = useHome();
  const bell = useHomeBell();
  const points = useCampusPoints();
  const [cardHeight, setCardHeight] = useState(0);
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
        {points.status === 'ready' && points.points.length > 0 ? (
          <CampusesMap
            campuses={points.points}
            padding={MAP_PADDING}
            attributionBottom={cardHeight + theme.space['2']}
            onSelect={(campus) => router.push({ pathname: '/find', params: { campus } })}
          />
        ) : null}
        <HomeBell count={bell} onOpen={() => router.push('/notifications')} />
        <View onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}>
          <WhereToCard
            onWhereTo={() => router.push('/find')}
            onOffer={() => router.push('/publish')}
          >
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
      </View>
      <MandatorySheet visible={intro.visible} onOpen={focusTitle} testID="home.howItWorks.sheet">
        <HowItWorksSheet onGotIt={intro.gotIt} titleRef={title} />
      </MandatorySheet>
    </View>
  );
}
