// The Requests tab (M13) as its route shows it (05 §2: a route file only re-exports a screen): the tab's
// large title for its stack, and the pure RequestsScreen. Until B33's database part reads
// `list_ride_requests`, it has no rows to pass, so the tab shows M13's empty state as the S8-Requests board
// draws it, the one line with Find a ride; Find a ride opens the Home tab, where "Where to?" is (M11), until
// M22 exists (B30). With no rows, no card's action can be pressed.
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
        onFindRide={() => router.navigate('/')}
        onOpen={noRow}
        onWithdraw={noRow}
        onRemoveRideRequest={noRow}
        onRetry={noRow}
      />
    </>
  );
}
