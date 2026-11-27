// AppSnackbar (07 §5.10, §11.3; 05 §4.6 `Toast`; S0-67): Paper's Snackbar, which draws the inverse colours,
// the 48 dp bar and its own fade. It confirms a reversible action ("Request sent") and can offer one action
// ("Undo"). The message is AppText in the secondary role and wraps. The action is our own text button, 48 dp
// and never cut, in place of Paper's Button (40 dp, one line; src/ui/OVERRIDES.md); a press calls it and
// dismisses. It stays 4 s, or 10 s with an action or while a screen reader is on: the time is ours, because
// Paper fixes its own before the screen reader has answered. It is announced politely: Paper's live region
// on Android, an announcement on iOS, which has none. The screen places it (8 dp above its ActionBar).
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { Snackbar, TouchableRipple } from 'react-native-paper';
import { useAppTheme } from '../theme/theme';
import { AppText } from './AppText';
import { withAlpha } from './colour';
import { RIPPLE } from './state';

/** How long a snackbar stays (07 §5.10; 05 §4.6 `Toast`). */
const SHORT_MS = 4_000;
/** With an action, or while a screen reader is on (07 §5.10; 05 §4.6 `Toast`). */
const LONG_MS = 10_000;

export interface SnackbarAction {
  label: string;
  onPress: () => void;
}

export interface AppSnackbarProps {
  visible: boolean;
  message: string;
  /** Called when the time is up and after the action: the screen then sets `visible` to false. */
  onDismiss: () => void;
  action?: SnackbarAction;
  testID?: string;
}

/** Whether a screen reader is on, kept up to date while the app runs. */
function useScreenReader(): boolean {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    let live = true;
    let heard = false; // a change heard before the first answer wins over it
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', (next) => {
      heard = true;
      setEnabled(next);
    });
    void AccessibilityInfo.isScreenReaderEnabled().then((next) => {
      if (live && !heard) setEnabled(next);
    });
    return () => {
      live = false;
      subscription.remove();
    };
  }, []);
  return enabled;
}

export function AppSnackbar({
  visible,
  message,
  onDismiss,
  action,
  testID = 'app-snackbar',
}: AppSnackbarProps) {
  const theme = useAppTheme();
  const screenReader = useScreenReader();
  const duration = action !== undefined || screenReader ? LONG_MS : SHORT_MS;

  // The newest onDismiss, so a screen that renders again does not start the time over.
  const dismiss = useRef(onDismiss);
  useEffect(() => {
    dismiss.current = onDismiss;
  }, [onDismiss]);
  useEffect(() => {
    if (!visible) return undefined;
    const timer = setTimeout(() => dismiss.current(), duration);
    return () => clearTimeout(timer);
  }, [visible, duration]);

  useEffect(() => {
    if (visible && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
    }
  }, [visible, message]);

  const ink = theme.colors.inversePrimary;
  return (
    <Snackbar
      visible={visible}
      onDismiss={onDismiss}
      // Paper's own timer is off: ours, above, counts the time.
      duration={Number.POSITIVE_INFINITY}
      contentStyle={{ marginHorizontal: theme.space['0'], marginVertical: theme.space['0'] }}
      testID={testID}
    >
      <View
        style={{
          minHeight: theme.size.touchMin,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.space['2'],
          paddingStart: theme.space['4'],
          paddingEnd: theme.space['2'],
        }}
      >
        <AppText
          role="secondary"
          style={{
            flex: 1,
            color: theme.colors.inverseOnSurface,
            paddingVertical: theme.space['3'],
            textAlign: 'auto',
          }}
        >
          {message}
        </AppText>
        {action === undefined ? null : (
          <TouchableRipple
            borderless
            onPress={() => {
              action.onPress();
              onDismiss();
            }}
            rippleColor={withAlpha(ink, RIPPLE)}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={{
              minHeight: theme.size.buttonMd,
              minWidth: theme.size.touchMin,
              flexShrink: 1,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: theme.radius.full,
              paddingVertical: theme.space['2'],
              paddingHorizontal: theme.space['3'],
            }}
            testID={`${testID}-action`}
          >
            <AppText role="buttonText" style={{ color: ink, flexShrink: 1, textAlign: 'auto' }}>
              {action.label}
            </AppText>
          </TouchableRipple>
        )}
      </View>
    </Snackbar>
  );
}
