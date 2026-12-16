// M11 Home at rest (05 §3.3, M11; S0-31, S0-84, S0-85; B25 the shell, B30 the card): no top bar and no title. The
// "Where to?" card sits at the bottom, attached above the tab bar: Where to? opens M22 ('/find'), Offer a ride the
// publish flow ('/publish', which sends a member who has not attested to M08 itself). Notes as built: the map
// behind the card comes with B14b, the bell with the inbox (B25), and the next ride and the attention line (S0-86,
// S0-87) with get_home's wiring. Right after the first run, Home opens with "How CoUSJ works" up (05 M11 S0-88;
// B24): Got it alone closes it, the screen behind is hidden from the screen reader while it is up, and focus
// moves to its title once it is open (a11y-annotations P9).
import { useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';
import { MandatorySheet, WhereToCard } from '../../../ui';
import { hiddenFromAccessibility } from '../../../ui/state';
import { HowItWorksSheet } from '../components/HowItWorksSheet';
import { useHowItWorksIntro } from '../how-it-works-intro';

export function HomeScreen() {
  const theme = useAppTheme();
  const router = useRouter();
  const intro = useHowItWorksIntro();
  const title = useRef<View>(null);
  const focusTitle = useCallback(() => {
    if (title.current !== null) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <View
        testID="home"
        {...(intro.visible ? hiddenFromAccessibility : {})}
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: theme.colors.background }}
      >
        <WhereToCard
          onWhereTo={() => router.push('/find')}
          onOffer={() => router.push('/publish')}
        />
      </View>
      <MandatorySheet visible={intro.visible} onOpen={focusTitle} testID="home.howItWorks.sheet">
        <HowItWorksSheet onGotIt={intro.gotIt} titleRef={title} />
      </MandatorySheet>
    </View>
  );
}
