// OfflineBanner (05 §4.1 S-OFF, §4.6; 07 §5.9, S0-70): offline is the neutral StatusStrip with 05's sentence
// and the time of the last load, which the caller formats; with no time (M02, where nothing was loaded;
// the S4-SignIn board) it reads "You're offline." alone. No Retry: the app reconnects by itself. It is said
// once for an offline episode, politely: the strip's live region on Android, and on iOS one announcement
// when the first banner shows, whatever the number of screens that hold one, and none for a later time or
// for a banner that joins one still showing; once every banner is gone, the next one is a new episode. The
// caller places it: at the top of a screen's content under the title, in the sheet's head on a map screen,
// and without its bottom line on Home's card (S0-88).
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StatusStrip } from './StatusStrip';

/** The banners on screen now, over every mounted screen: the first one says the sentence. */
let showing = 0;

export interface OfflineBannerProps {
  /** The time of the last load, already formatted ("07:12"); none where nothing was loaded (M02). */
  updated?: string;
  /** False drops the strip's 2 dp bottom line (Home, S0-88). */
  line?: boolean;
  testID?: string;
}

export function OfflineBanner({ updated, line, testID = 'offline-banner' }: OfflineBannerProps) {
  const { t } = useTranslation();
  const text =
    updated === undefined
      ? t('states.offline.short')
      : t('states.offline.banner', { time: updated });
  // The sentence as the banner first shows it: a later time is not said again.
  const first = useRef(text);
  useEffect(() => {
    showing += 1;
    if (showing === 1 && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibilityWithOptions(first.current, { queue: true });
    }
    return () => {
      showing -= 1;
    };
  }, []);
  // The strip's own iOS announcement is off: it would speak for every banner and every new time.
  return <StatusStrip kind="neutral" text={text} line={line} announce={false} testID={testID} />;
}
