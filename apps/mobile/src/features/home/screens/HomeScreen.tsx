// M11 Home, the shell (05 §3.3, B25): no top bar and no title. The map, the "Where to?" card and the bell
// with its header row come in B30 (layout A, S0-31) and with the inbox. Right after the first run, Home opens
// with "How CoUSJ works" up (05 M11 S0-88; B24): Got it alone closes it, the screen behind is hidden from the
// screen reader while it is up, and focus moves to its title once it is open (a11y-annotations P9).
import { useCallback, useRef } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { useAppTheme } from '../../../theme/theme';
import { MandatorySheet } from '../../../ui';
import { hiddenIf } from '../../../ui/state';
import { HowItWorksSheet } from '../components/HowItWorksSheet';
import { useHowItWorksIntro } from '../how-it-works-intro';

export function HomeScreen() {
  const theme = useAppTheme();
  const intro = useHowItWorksIntro();
  const title = useRef<View>(null);
  const focusTitle = useCallback(() => {
    if (title.current !== null) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, []);
  return (
    <View style={{ flex: 1 }}>
      <View
        testID="home"
        {...hiddenIf(intro.visible)}
        style={{ flex: 1, backgroundColor: theme.colors.background }}
      />
      <MandatorySheet visible={intro.visible} onOpen={focusTitle} testID="home.howItWorks.sheet">
        <HowItWorksSheet onGotIt={intro.gotIt} titleRef={title} />
      </MandatorySheet>
    </View>
  );
}
