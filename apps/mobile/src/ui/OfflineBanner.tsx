// OfflineBanner (05 §4.1 S-OFF, §4.6; 07 §5.9, S0-70): offline is the neutral StatusStrip with 05's sentence
// and the time of the last load, which the caller formats; with no time (M02, where nothing was loaded;
// the S4-SignIn board) it reads "You're offline." alone. No Retry: the app reconnects by itself. It is said
// once for an offline episode, politely. On Android the strip is a polite live region. On iOS the first
// banner that shows announces the short sentence, "You're offline.", with no time, since several mounted
// screens can each show another time; a banner that joins one still showing, a later time, or a banner
// swapped for another in one commit say nothing. The episode ends once every banner is gone. The caller
// places it: at the top of a screen's content under the title, in the sheet's head on a map screen, and
// without its bottom line on Home's card (S0-88).
import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StatusStrip } from './StatusStrip';

/** The banners on screen now, over every mounted screen. */
let showing = 0;
/** True from the first banner of an offline episode until every banner is gone. */
let said = false;

export interface OfflineBannerProps {
  /** The time of the last load, already formatted ("07:12"); none where nothing was loaded (M02). */
  updated?: string;
  /** False drops the strip's 2 dp bottom line (Home, S0-88). */
  line?: boolean;
  testID?: string;
}

export function OfflineBanner({ updated, line, testID = 'offline-banner' }: OfflineBannerProps) {
  const { t } = useTranslation();
  const short = t('states.offline.short');
  const text = updated === undefined ? short : t('states.offline.banner', { time: updated });
  useEffect(() => {
    showing += 1;
    if (!said) {
      said = true;
      if (Platform.OS === 'ios') {
        AccessibilityInfo.announceForAccessibilityWithOptions(short, { queue: true });
      }
    }
    return () => {
      showing -= 1;
      // Not in the cleanup itself: React runs a commit's cleanups before its new effects, so a banner
      // swapped for another would end the episode and start it again. A microtask later, the count tells.
      queueMicrotask(() => {
        if (showing === 0) said = false;
      });
    };
  }, [short]);
  // The strip's own iOS announcement is off: it would speak for every banner and every new time.
  return <StatusStrip kind="neutral" text={text} line={line} announce={false} testID={testID} />;
}
