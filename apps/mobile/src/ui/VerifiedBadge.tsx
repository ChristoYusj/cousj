// VerifiedBadge (07 §5.7, S0-35, S0-38; 05 §4.6): the earned mark, a milestone kept for good. It takes only
// the read model's boolean `verified`, never a date or a reason, and renders nothing at all when it is false:
// no "New" tag, no grey icon, no space kept. `inline`, after a name: the 18 dp teal check, an image named
// "Verified" (`common.verified`), or hidden when the row around it is read as one and says the word itself.
// `card`, on the person card: the check and the word "Verified", over the line `person.verifiedExplainer`.
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useAppTheme } from '../theme/theme';
import { AppIcon } from './AppIcon';
import { AppText } from './AppText';

export interface VerifiedBadgeProps {
  /** The member-facing response's `verified` (03 DL-19, 02 §5.5). */
  verified: boolean;
  variant: 'inline' | 'card';
  /** Inline only: the row's own name says "Verified", so the check is not read again. */
  decorative?: boolean;
}

export function VerifiedBadge({ verified, variant, decorative = false }: VerifiedBadgeProps) {
  const theme = useAppTheme();
  const { t } = useTranslation();
  if (!verified) return null;
  if (variant === 'inline') {
    return (
      <AppIcon
        name="verified"
        size="sm"
        color="success"
        accessibilityLabel={decorative ? undefined : t('common.verified')}
      />
    );
  }
  return (
    <View style={{ gap: theme.space['1'] }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.space['1'] }}>
        <AppIcon name="verified" size="sm" color="success" />
        <AppText role="chip" style={{ color: theme.colors.success }}>
          {t('common.verified')}
        </AppText>
      </View>
      <AppText role="secondary" style={{ color: theme.colors.onSurfaceVariant }}>
        {t('person.verifiedExplainer')}
      </AppText>
    </View>
  );
}
