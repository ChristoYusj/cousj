// StatusStrip (07 §5.9, S0-67, S0-70, S0-71; 05 §4.6 "Banner"): the one strip style of the TEST MODE banner,
// a warning, a trip's state, offline and a failed refresh. Radius 8, the kind's container colour, a 2 dp
// bottom line in the darker tone, a 16 dp icon and text in the chip role (12/16 semibold) in the "on" colour,
// padded 8 × 12; the error kind takes the secondary size, semibold (sectionTitle's style, read as text) and
// a 20 dp icon (S0-71; size.iconStripLarge). A second line sits under the first at the same size in the
// regular weight. It is said when it shows and when its words change (05 §14, WCAG 4.1.3): a live region
// on Android, polite, and assertive for an error; one announcement on iOS, queued, and at once for an error
// (as AppTextField says a field's error). `announce={false}` leaves the iOS announcement to the caller.
// With onPress the strip is itself the button: at least 48 dp, its action word ("Review", "Try again") and
// a chevron at its end, read as one name with its action, no button inside, the chevron at the icon's
// size; with no action word it ends in a 20 dp chevron alone (Home's attention strip, S0-87, as the
// S5-Attention board draws it). `line={false}` drops the bottom line: the red refused box of the sign-in
// page (S0-74) and Home's strips (S0-87, S0-88). The text is never cut: it wraps and the strip grows.
// Press feedback is Paper's ripple (07 §3.8). While its action runs (`busy`) a strip that acts is busy and
// disabled, as AppButton is while loading (07 §5.1), with the same look and the same name.
import type { AppIconName } from '@cousj/design-tokens/icons';
import { tk } from '@cousj/i18n';
import { useEffect } from 'react';
import { AccessibilityInfo, Platform, View, type ViewStyle } from 'react-native';
import { TouchableRipple } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIcon, type IconColour } from './AppIcon';
import { AppText, type TextRole } from './AppText';
import { withAlpha } from './colour';
import { RIPPLE } from './state';

/** 07 §5.9's five kinds; the success kind is open. */
export type StripKind = 'test' | 'warning' | 'info' | 'neutral' | 'error';

/** The word at the end of a strip that acts (05 §13.3, 07 §5.11). */
export type StripAction = 'review' | 'retry';

interface StripLook {
  fill: IconColour;
  line: IconColour;
  ink: IconColour;
  icon: AppIconName;
}

/** The container, the darker line, the "on" colour and the icon of each kind (07 §5.9). */
const LOOK: Record<StripKind, StripLook> = {
  test: { fill: 'testMode', line: 'testModeBorder', ink: 'onTestMode', icon: 'testMode' },
  warning: {
    fill: 'warningContainer',
    line: 'warning',
    ink: 'onWarningContainer',
    icon: 'promise.risk', // clock-alert-outline
  },
  info: { fill: 'infoContainer', line: 'info', ink: 'onInfoContainer', icon: 'edit' },
  neutral: { fill: 'surfaceVariant', line: 'outline', ink: 'onSurface', icon: 'offline' },
  error: { fill: 'errorContainer', line: 'error', ink: 'onErrorContainer', icon: 'status.error' },
};

const ACTION = { review: tk('common.review'), retry: tk('common.tryAgain') } as const;

const LINE = 2; // the bottom line's width, 2 dp (07 §5.9)

interface StripBase {
  kind: StripKind;
  /** The strip's words, already translated. */
  text: string;
  /** A second line under the first, in the regular weight (a driver's change, S0-67). */
  detail?: string;
  /** In place of the kind's own icon. */
  icon?: AppIconName;
  /** False drops the 2 dp bottom line (S0-74's refused box; Home's strips, S0-87 and S0-88). */
  line?: boolean;
  /** False leaves the iOS announcement to the caller (OfflineBanner says it once for an offline episode). */
  announce?: boolean;
  testID?: string;
}

/** A strip that acts is the button; a plain strip is text and takes no action word and no busy state. */
export type StatusStripProps = StripBase &
  (
    | {
        onPress: () => void;
        action?: StripAction;
        /** True while the action runs: the strip is busy and disabled, and looks the same. */
        busy?: boolean;
      }
    | { onPress?: undefined; action?: undefined; busy?: undefined }
  );

export function StatusStrip({
  kind,
  text,
  detail,
  icon,
  line = true,
  announce = true,
  onPress,
  action,
  busy = false,
  testID = 'status-strip',
}: StatusStripProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const look = LOOK[kind];
  const error = kind === 'error';
  const ink = theme.colors[look.ink];
  const role: TextRole = error ? 'sectionTitle' : 'chip';
  const iconSize = error ? 'stripLarge' : 'strip';
  const acts = onPress !== undefined;
  const word = acts && action !== undefined ? t(ACTION[action]) : undefined;
  const live = error ? 'assertive' : 'polite';
  // What the screen reader says: the name of a strip that acts, the words of a plain one.
  const name = [text, detail, word].filter((part) => part !== undefined).join(', ');
  useEffect(() => {
    if (announce && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibilityWithOptions(name, { queue: !error });
    }
  }, [announce, name, error]);
  const box: ViewStyle = {
    backgroundColor: theme.colors[look.fill],
    borderRadius: theme.radius.sm,
    borderBottomWidth: line ? LINE : 0,
    borderBottomColor: theme.colors[look.line],
  };
  const row = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: acts ? 'center' : 'flex-start',
        gap: theme.space['2'],
      }}
    >
      <AppIcon name={icon ?? look.icon} size={iconSize} color={look.ink} />
      <View style={{ flex: 1 }}>
        <AppText role={role} accessibilityRole="text" style={{ color: ink }}>
          {text}
        </AppText>
        {detail === undefined ? null : (
          <AppText role={error ? 'secondary' : 'caption'} style={{ color: ink }}>
            {detail}
          </AppText>
        )}
      </View>
      {acts ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['1'] }}>
          {word === undefined ? null : (
            <AppText role={role} accessibilityRole="text" style={{ color: ink }}>
              {word}
            </AppText>
          )}
          {/* After its action word the chevron is the icon's size; alone it is 20 dp (S0-87). */}
          <AppIcon
            name="chevron.next"
            size={word === undefined ? 'stripLarge' : iconSize}
            color={look.ink}
          />
        </View>
      ) : null}
    </View>
  );
  if (onPress === undefined) {
    return (
      <View
        testID={testID}
        accessibilityLiveRegion={live}
        style={{
          ...box,
          paddingVertical: theme.space['2'],
          paddingHorizontal: theme.space['3'],
        }}
      >
        {row}
      </View>
    );
  }
  return (
    <TouchableRipple
      borderless
      onPress={onPress}
      disabled={busy}
      rippleColor={withAlpha(ink, RIPPLE)}
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityState={{ disabled: busy, busy }}
      accessibilityLiveRegion={live}
      testID={testID}
      style={{
        ...box,
        minHeight: theme.size.touchMin,
        minWidth: theme.size.touchMin,
        justifyContent: 'center',
        // The 48 dp holds two lines at 100 %; the padding keeps a larger text off the edges.
        paddingVertical: theme.space['1'],
        paddingStart: theme.space['3'],
        paddingEnd: theme.space['2'],
      }}
    >
      {row}
    </TouchableRipple>
  );
}
