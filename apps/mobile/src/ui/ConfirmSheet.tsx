// ConfirmSheet (07 §5.10 as amended Sat 10 Oct 2026, S0-67, D2; ADR 0013): a confirmation with a consequence
// is a modal sheet from the bottom, `@gorhom/bottom-sheet`'s BottomSheetModal over a scrim (the `backdrop`
// token). White, the top corners `radius.xl` and a handle; the title asking the question (`screenTitle`, a
// header), the body as the S8-Accept board draws it, then two full-width 56 dp buttons stacked: the action on
// top (filled, or destructive) and the way out under it (outlined `tertiary`). The scrim, back and a swipe
// down keep: they call onCancel, never the action. While the action runs (`busy`) the action shows its
// spinner, the way out is disabled and nothing closes the sheet. For the screen reader (a11y-annotations
// P9): the content is modal on iOS and focus moves to the title when the sheet opens; hiding the screen
// behind it on Android is the screen's part, which knows when its sheet is open.
import type { AppIconName } from '@cousj/design-tokens/icons';
import { tokens } from '@cousj/design-tokens';
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppTheme } from '../theme/theme';
import { AppButton } from './AppButton';
import { AppText } from './AppText';

export interface SheetAction {
  label: string;
  onPress: () => void;
  icon?: AppIconName;
  /** The error colours, for an action that removes or cancels something (07 §5.1 `destructive`). */
  destructive?: boolean;
  /** The action runs: its spinner shows and the sheet stays open. */
  busy?: boolean;
}

export interface ConfirmSheetProps {
  visible: boolean;
  title: string;
  body?: string;
  confirm: SheetAction;
  cancelLabel: string;
  /** Cancel, the scrim, back and a swipe down. */
  onCancel: () => void;
  testID?: string;
}

export function ConfirmSheet({
  visible,
  title,
  body,
  confirm,
  cancelLabel,
  onCancel,
  testID = 'confirm-sheet',
}: ConfirmSheetProps) {
  const theme = useAppTheme();
  const insets = useSafeAreaInsets();
  const sheet = useRef<BottomSheetModal>(null);
  const heading = useRef<View>(null);
  // Mounted from the moment it opens until the library says the closing animation ended.
  const [mounted, setMounted] = useState(visible);
  const busy = confirm.busy === true;
  const latest = useRef({ visible, busy, onCancel });
  useEffect(() => {
    latest.current = { visible, busy, onCancel };
  }, [visible, busy, onCancel]);
  const focusTitle = useCallback(() => {
    if (heading.current !== null)
      AccessibilityInfo.sendAccessibilityEvent(heading.current, 'focus');
  }, []);

  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!mounted) return;
    if (visible) {
      sheet.current?.present();
      focusTitle();
    } else {
      sheet.current?.dismiss();
    }
  }, [mounted, visible, focusTitle]);

  useEffect(() => {
    if (!visible) return undefined;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!latest.current.busy) latest.current.onCancel();
      return true;
    });
    return () => subscription.remove();
  }, [visible]);

  // The library closed the sheet: by a swipe or the scrim while it was meant to be open (a cancel), or at the
  // end of the closing animation that `visible` false started.
  const dismissed = useCallback(() => {
    setMounted(false);
    if (latest.current.visible) latest.current.onCancel();
  }, []);

  const backdrop = useCallback(
    (props: BottomSheetBackdropProps) => (
      <BottomSheetBackdrop
        {...props}
        appearsOnIndex={0}
        disappearsOnIndex={-1}
        opacity={1}
        pressBehavior={busy ? 'none' : 'close'}
        style={[props.style, { backgroundColor: theme.colors.backdrop }]}
      />
    ),
    [busy, theme.colors.backdrop],
  );

  if (!mounted) return null;
  return (
    <BottomSheetModal
      ref={sheet}
      onDismiss={dismissed}
      // The content is drawn once the sheet starts to open: focus its title when it is open.
      onChange={(index) => {
        if (index >= 0) focusTitle();
      }}
      enablePanDownToClose={!busy}
      backdropComponent={backdrop}
      backgroundStyle={{
        backgroundColor: theme.colors.surface,
        borderTopStartRadius: theme.radius.xl,
        borderTopEndRadius: theme.radius.xl,
      }}
      handleIndicatorStyle={{ backgroundColor: theme.colors.onSurfaceVariant }}
    >
      <BottomSheetView>
        <View
          testID={testID}
          accessibilityViewIsModal
          style={{
            paddingHorizontal: tokens.layout.gutter,
            paddingTop: theme.space['2'],
            paddingBottom: theme.space['3'] + insets.bottom,
            gap: theme.space['3'],
          }}
        >
          {/* Paper's Text gives its ref no node to focus, so the header is a View around the title. */}
          <View ref={heading} accessible accessibilityRole="header" accessibilityLabel={title}>
            <AppText
              role="screenTitle"
              accessibilityRole="none"
              style={{ color: theme.colors.onSurface }}
            >
              {title}
            </AppText>
          </View>
          {body === undefined ? null : (
            <AppText role="body" style={{ color: theme.colors.onSurface }}>
              {body}
            </AppText>
          )}
          <View style={{ gap: theme.space['3'], marginTop: theme.space['2'] }}>
            <AppButton
              size="lg"
              variant={confirm.destructive === true ? 'destructive' : 'primary'}
              label={confirm.label}
              icon={confirm.icon}
              loading={busy}
              onPress={confirm.onPress}
              testID={`${testID}-confirm`}
            />
            <AppButton
              size="lg"
              variant="tertiary"
              label={cancelLabel}
              disabled={busy}
              onPress={onCancel}
              testID={`${testID}-cancel`}
            />
          </View>
        </View>
      </BottomSheetView>
    </BottomSheetModal>
  );
}
