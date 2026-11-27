// OfflineBanner (05 §4.1 S-OFF, §4.6; 07 §5.9, S0-70): offline is the neutral StatusStrip with 05's sentence
// and the time of the last load, which the caller formats. No Retry: the app reconnects by itself. It is
// said once, politely: the strip's live region on Android, one announcement on iOS when it shows (as
// AppTextField says an error), and not again when the screen draws again. The caller places it: at the top
// of a screen's content under the title, in the sheet's head on a map screen, and without its bottom line
// on Home's card (S0-88).
import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { useTranslation } from 'react-i18next';
import { StatusStrip } from './StatusStrip';

export interface OfflineBannerProps {
  /** The time of the last load, already formatted ("07:12"). */
  updated: string;
  /** False drops the strip's 2 dp bottom line (Home, S0-88). */
  line?: boolean;
  testID?: string;
}

export function OfflineBanner({ updated, line, testID = 'offline-banner' }: OfflineBannerProps) {
  const { t } = useTranslation();
  const text = t('state.offline.banner', { time: updated });
  const announced = useRef(false);
  useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibilityWithOptions(text, { queue: true });
    }
  }, [text]);
  return <StatusStrip kind="neutral" text={text} line={line} testID={testID} />;
}
