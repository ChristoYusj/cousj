// PermissionState (05 §4.1 S-PERM, §10.1, §10.2; 07 §5.11 "App-level"): a needed OS permission is denied
// and the phone will not ask again. The EmptyState form: the tile, the kind's line, "Open settings"
// (filled) and the way out that needs no permission, "Close" (outlined). Never a dead end: both callbacks
// are required. Location reads 05 §10.1's line. 05 §10.2 gives no sentence for notifications: its line is
// a default, applied until the student answers. src/ui stays pure: the caller opens the phone's settings
// and hosts the state (a sheet, a screen).
import type { AppIconName } from '@cousj/design-tokens/icons';
import { tk } from '@cousj/i18n';
import { useTranslation } from 'react-i18next';
import { EmptyState } from './EmptyState';

/** The permissions a member can deny in v1's Core (05 §10.1, §10.2). */
export type PermissionKind = 'location' | 'notifications';

/** The tile's glyph and the line of each kind. */
const LOOK = {
  location: { icon: 'locate', text: tk('pin.location.off') },
  notifications: { icon: 'inbox', text: tk('notifications.off') },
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
