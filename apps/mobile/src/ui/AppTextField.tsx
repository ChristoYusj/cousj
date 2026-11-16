// AppTextField (07 §5.2, S0-68 "E1 Outlined"; 05 §4.6's TextField): Paper's outlined TextInput with
// HelperText. Paper draws the 1 dp `outline` edge, the 2 dp `primary` edge while focused (and the `error`
// one on an error) and the floating label, which is always visible; the wrapper sets radius 16
// (`radius.md`) and a white fill. The helper is read as the field's hint; an error replaces it, with the
// error icon, is read as the hint instead and is announced when it appears (a polite live region on
// Android; on iOS, which has none, an announcement: 05's 4.1.3 row). With a limit, a counter
// ("40 / 200") sits under the end edge and the field refuses the characters past it. The OS text size
// grows every text with no cap (07 §3.3; Paper caps at 1.5: src/ui/OVERRIDES.md).
import { useEffect } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { HelperText, TextInput } from 'react-native-paper';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppText } from './AppText';

/** React Native's "no cap" for maxFontSizeMultiplier. */
const NO_CAP = 0;

export interface AppTextFieldProps {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  helper?: string;
  /** Shown in place of the helper, in the error colour. */
  error?: string;
  /** The most characters the field takes; a counter shows under the end edge. */
  maxLength?: number;
  multiline?: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
  testID?: string;
}

export function AppTextField({
  label,
  value,
  onChangeText,
  helper,
  error: given,
  maxLength,
  multiline = false,
  onFocus,
  onBlur,
  testID = 'app-text-field',
}: AppTextFieldProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  // An empty error, or one of only white space, is no error: the helper stays and nothing turns red or is
  // announced (the retro review of #81 and round 1 of the retro lane, B01b).
  const error = given?.trim() === '' ? undefined : given;
  const hint = error ?? helper;
  const counted = { count: value.length, max: maxLength };
  useEffect(() => {
    if (error !== undefined && Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibilityWithOptions(error, { queue: true });
    }
  }, [error]);
  return (
    <View testID={testID}>
      <TextInput
        mode="outlined"
        label={label}
        value={value}
        onChangeText={(text) =>
          onChangeText(maxLength === undefined ? text : text.slice(0, maxLength))
        }
        maxLength={maxLength}
        multiline={multiline}
        error={error !== undefined}
        onFocus={onFocus}
        onBlur={onBlur}
        accessibilityLabel={label}
        accessibilityHint={hint}
        maxFontSizeMultiplier={NO_CAP}
        outlineStyle={{ borderRadius: theme.radius.md }}
        style={{ backgroundColor: theme.colors.surface }}
        contentStyle={{ minHeight: theme.size.touchMin }}
        testID={`${testID}-input`}
      />
      {hint === undefined && maxLength === undefined ? null : (
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['1'] }}>
          {error !== undefined ? (
            <View
              testID={`${testID}-error-icon`}
              style={{ flexDirection: 'row', flexShrink: 1, alignItems: 'center' }}
            >
              <AppIcon name="status.error" size="sm" color="error" />
              <HelperText
                type="error"
                visible
                accessibilityLiveRegion="polite"
                maxFontSizeMultiplier={NO_CAP}
                style={{ flexShrink: 1 }}
              >
                {error}
              </HelperText>
            </View>
          ) : helper !== undefined ? (
            <HelperText
              type="info"
              visible
              maxFontSizeMultiplier={NO_CAP}
              style={{ flexShrink: 1 }}
            >
              {helper}
            </HelperText>
          ) : null}
          {maxLength === undefined ? null : (
            <AppText
              role="caption"
              accessibilityLabel={t('common.field.counter.a11y', counted)}
              style={{
                marginStart: 'auto',
                paddingTop: theme.space['1'],
                color: theme.colors.onSurfaceVariant,
              }}
            >
              {t('common.field.counter', counted)}
            </AppText>
          )}
        </View>
      )}
    </View>
  );
}
