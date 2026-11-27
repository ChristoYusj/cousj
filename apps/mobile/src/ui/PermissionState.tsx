// PermissionState (05 §4.1 S-PERM, §10.1; 07 §5.11 "App-level"): a needed OS permission is denied and the
// phone will not ask again. The EmptyState form: the tile, the kind's line, "Open settings" (filled) and
// the way out that needs no permission, "Close" (outlined). Never a dead end: both callbacks are required.
// One kind, location, with 05 §10.1's line; `kind` stays a prop so a designed kind can join. Denied
// notifications are not one: 05 §10.2 gives them to M64 (the state and Open settings) and to Home's
// banner. src/ui stays pure: the caller opens the phone's settings and hosts the state (a sheet, a screen).
import type { AppIconName } from '@cousj/design-tokens/icons';
import { tk } from '@cousj/i18n';
import { useTranslation } from 'react-i18next';
import { EmptyState } from './EmptyState';

/** The denied permissions drawn in this form (05 §10.1). */
export type PermissionKind = 'location';

/** The tile's glyph and the line of each kind. */
const LOOK = {
  location: { icon: 'locate', text: tk('pin.location.off') },
} as const satisfies Record<PermissionKind, { icon: AppIconName; text: string }>;

export interface PermissionStateProps {
  kind: PermissionKind;
  /** Opens the phone's settings for the app (the caller's: `Linking` stays out of src/ui). */
  onOpenSettings: () => void;
  /** The way out that needs no permission. */
  onClose: () => void;
  testID?: string;
}

export function PermissionState({
  kind,
  onOpenSettings,
  onClose,
  testID = 'permission-state',
}: PermissionStateProps) {
  const { t } = useTranslation();
  const look = LOOK[kind];
  return (
    <EmptyState
      icon={look.icon}
      text={t(look.text)}
      primary={{ label: t('common.openSettings'), onPress: onOpenSettings }}
      secondary={{ label: t('common.close'), onPress: onClose }}
      testID={testID}
    />
  );
}
