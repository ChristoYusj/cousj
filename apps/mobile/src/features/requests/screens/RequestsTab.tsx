// The Requests tab (M13) as its route shows it (05 §2: a route file only re-exports a screen): the tab's
// large title for its stack, and the pure RequestsScreen. Until B33's database part reads
// `list_ride_requests`, it has no rows to pass, so the tab shows M13's empty state (05 M13; the S2-Welcome
// board's drawing, S0-59) with no Find a ride: M22 has no route until B30, and a dead link is not allowed
// (05 M13, 07 §5.11 as amended Sat 28 Nov 2026); B30 gives the action with its navigation test. With no
// rows, no card's action can be pressed.
import { Stack, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { RequestsState } from '../types';
import { RequestsScreen } from './RequestsScreen';

const NO_ROWS: RequestsState = { status: 'ready', toAnswer: [], sent: [], history: [] };
const noRow = () => undefined;

export function RequestsTab() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ title: t('requests.title') }} />
      <RequestsScreen
        state={NO_ROWS}
        onOpen={noRow}
        onWithdraw={noRow}
        onRemoveRideRequest={noRow}
        onRetry={noRow}
        onHelp={() => router.push('/help')}
      />
    </>
  );
}
