// The Profile tab as its route shows it (05 §2: a route file only re-exports a screen): B25's shell, the large
// title on the white page, until M15 (ProfileScreen) is wired. Its data hook is on main (queries.ts's
// useMyProfile, #175); what waits is its Sign out, which the route confirms first (Q85; 07 ConfirmSheet, built
// with B27's bottom sheet). Until then the shell, not a loading state that would never end.
import { useTranslation } from 'react-i18next';
import { TabShell } from '../../shell';

export function ProfileTab() {
  const { t } = useTranslation();
  return <TabShell title={t('profile.title')} screen="profile" page="surface" />;
}
