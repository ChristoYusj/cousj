// M10 "Update required / maintenance" (05 §5 M10, S0-82): both states keep the splash: a white screen,
// USJ's full logo in the middle (160 wide, decorative: the sentence carries the meaning), the sentence
// under it in ink, then its filled button at full width: Update (the download icon) or Try again.
// Emergency (X5) joins at the bottom with its extra. A pure screen: the actions are the caller's.
import { Image, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import logo from '../../../../assets/brand/splash-usj.png';
import { useAppTheme } from '../../../theme/theme';
import { AppButton, AppText } from '../../../ui';

const LOGO_WIDTH = 160; // S0-82: "USJ's full logo in the middle (160)"
const LOGO_RATIO = 1024 / 408; // the picture's own width over its height

export type UpdateRequiredScreenProps =
  | {
      kind: 'update';
      /** Opens the store page, or the latest test build in staging. */
      onUpdate: () => void;
    }
  | {
      kind: 'maintenance';
      /** When the maintenance ends, already formatted in Beirut time ("06:00"). */
      until: string;
      onRetry: () => void;
      /** True while the retry runs: Try again is busy and disabled. */
      retrying?: boolean;
    };

export function UpdateRequiredScreen(props: UpdateRequiredScreenProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  return (
    // A scroll view, so a large text that does not fit scrolls; when it fits, the content is centred.
    <ScrollView
      testID="update-required"
      style={{ flex: 1, backgroundColor: theme.colors.surface }}
      contentContainerStyle={{
        flexGrow: 1,
        paddingTop: top,
        paddingBottom: bottom,
        paddingHorizontal: theme.space['4'],
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.space['6'],
      }}
    >
      <Image
        source={logo}
        resizeMode="contain"
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ width: LOGO_WIDTH, aspectRatio: LOGO_RATIO }}
        testID="update-required-logo"
      />
      <AppText role="body" style={{ color: theme.colors.onSurface, textAlign: 'center' }}>
        {props.kind === 'update'
          ? t('update.required.message')
          : t('update.maintenance.message', { time: props.until })}
      </AppText>
      <View style={{ alignSelf: 'stretch' }}>
        {props.kind === 'update' ? (
          <AppButton
            size="lg"
            icon="export"
            label={t('update.required.action')}
            onPress={props.onUpdate}
            testID="update-required-action"
          />
        ) : (
          <AppButton
            size="lg"
            label={t('common.tryAgain')}
            onPress={props.onRetry}
            loading={props.retrying ?? false}
            testID="update-required-action"
          />
        )}
      </View>
    </ScrollView>
  );
}
