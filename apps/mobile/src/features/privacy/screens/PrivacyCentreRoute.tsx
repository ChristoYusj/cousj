// M58's route (05 §3.2 `(account)/privacy/index`; B43, the small privacy page): what the route file re-exports.
// The rows open 05 §3.2's paths: "What CoUSJ keeps about you" its list (`/privacy/what-we-keep`), the notice
// M66 (`/legal/privacy_notice`), and Consents, Download my data and Delete my account their pages, M59 to
// M61, which the rest of B43 builds (M68 until then, as M09's rows do: decisions log, Thu 3 Dec 2026). The
// contact row opens the mail app at get_public_config's `support.contact_email` (help's useSupportAddress), parsed as one
// plain address; with none, the row is not shown. A suspended or banned member reaches the page too (05 §3.1).
import { useRouter } from 'expo-router';
import { Linking } from 'react-native';
import { useSupportAddress } from '../../help';
import { PrivacyCentreScreen, type PrivacyDestination } from './PrivacyCentreScreen';

const PATHS = {
  whatWeKeep: '/privacy/what-we-keep',
  consents: '/privacy/consents',
  export: '/privacy/export',
  notice: '/legal/privacy_notice',
  delete: '/privacy/delete',
} as const satisfies Record<Exclude<PrivacyDestination, 'contact'>, string>;

/** Back, or to the index when the page was opened first (a deep link). */
export function usePrivacyBack(): () => void {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}

export function PrivacyCentreRoute() {
  const router = useRouter();
  const onBack = usePrivacyBack();
  // The data-protection contact is the public support address (05 M58): B26's read, shared (05 §2: through the index).
  const support = useSupportAddress();
  const email = support.status === 'ready' ? support.address : null;
  const onOpen = (destination: PrivacyDestination) => {
    if (destination !== 'contact') router.push(PATHS[destination]);
    // The mail app may be missing: nothing else to do, and nothing of the failure is kept.
    else if (email !== null) Linking.openURL(`mailto:${email}`).catch(() => undefined);
  };
  return <PrivacyCentreScreen contact={email !== null} onOpen={onOpen} onBack={onBack} />;
}
