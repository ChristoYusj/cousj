// The Requests tab (M13) as its route shows it (05 §2: a route file only re-exports a screen): the tab's
// large title for its stack, and the pure RequestsScreen fed by useRideRequests (B33, Z2). A card will open its
// request (M29, `/request/<id>`, Z3: no page exists yet, so it opens nothing); Withdraw on a request I sent takes it back and reads the boxes again. With
// no rows, M13's empty state shows with no Find a ride: M22 has no link from here until B30 gives the action
// with its navigation test (05 M13, 07 §5.11 as amended Sat 28 Nov 2026); no card's action can be pressed then.
import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWithdrawRequest } from '../../trip';
import { useRideRequests } from '../requests-queries';
import { RequestsScreen } from './RequestsScreen';

const noRow = () => undefined;

export function RequestsTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const { state, refetch } = useRideRequests();
  const { submitting, withdraw } = useWithdrawRequest();
  const [withdrawing, setWithdrawing] = useState<string | undefined>(undefined);
  return (
    <>
      <Stack.Screen options={{ title: t('requests.title') }} />
      <RequestsScreen
        state={state}
        busyId={submitting ? withdrawing : undefined}
        // M29's route, `/request/<id>`, comes with Z3: until it exists a card opens nothing, since a dead link is
        // not allowed (07 §5.11 as amended Sat 28 Nov 2026). Z3 passes the push here.
        onOpen={noRow}
        onWithdraw={(id) => {
          // A press while a withdraw runs sends nothing, so the busy mark stays on the card that is running.
          if (submitting) return;
          setWithdrawing(id);
          // Whatever the answer (taken back, already expired or gone), the boxes are read again for the truth.
          void withdraw(id).then((answer) => {
            if (answer !== null) refetch();
          });
        }}
        onRemoveRideRequest={noRow}
        onRetry={refetch}
        onHelp={() => router.push('/help')}
      />
    </>
  );
}
