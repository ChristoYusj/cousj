// M26 wired (05 M26, §3.2 `(app)/trip/[tripId]/index.tsx`; B28 part 4, with B31): what the trip's route shows.
// It reads get_trip (useTrip): the driver relation is the driver's sheet, whose requests row opens the Requests
// tab and whose Edit trip row opens M30 (B36 part 4c); every other answer is the passenger's page (B31's
// PassengerTrip): the requester's page, or none for not_found (a prospect reads the find session's row; a trip
// no read knows is "no longer available"). The link's `show=driver` opens the driver's card there (M23). Another failure is an ErrorState with Try again.
// The page reads the trip again each time it comes back into view (after M30's Save changes; B36 part 4c), not
// on its first focus, which is the first read's; the trip shown stays until the answer.
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../lib/errors';
import { useAppTheme } from '../../../theme/theme';
import { ErrorState } from '../../../ui';
import { useTrip } from '../useTrip';
import { DriverTripSheet } from './DriverTripSheet';
import { PassengerTrip } from './PassengerTrip';

const REF = 'M26';

export function TripRoute() {
  const router = useRouter();
  const theme = useAppTheme();
  const { t } = useTranslation();
  const { tripId = '', show } = useLocalSearchParams<{ tripId?: string; show?: string }>();
  const { query, refetch } = useTrip(tripId);
  const focused = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (focused.current) refetch();
      focused.current = true;
    }, [refetch]),
  );

  if (query.status === 'loading') {
    return <View style={{ flex: 1, backgroundColor: theme.colors.surface }} />;
  }
  if (query.status === 'error') {
    const failure = errorText(query.error, REF);
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
        <ErrorState
          text={t(failure.key, failure.params)}
          onRetry={refetch}
          onHelp={() => router.push('/help')}
          retrying={query.retrying}
          testID="trip.error"
        />
      </View>
    );
  }
  if (query.status === 'ready' && query.trip.relation === 'driver') {
    const trip = query.trip;
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.surface }}>
        <DriverTripSheet
          trip={trip}
          now={new Date()}
          onRequests={() => router.push('/requests')}
          onEdit={() =>
            router.push({ pathname: '/trip/[tripId]/edit', params: { tripId: trip.id } })
          }
        />
      </View>
    );
  }
  return (
    <PassengerTrip
      tripId={tripId}
      page={query.status === 'ready' && query.trip.relation === 'requester' ? query.trip : null}
      onChanged={refetch}
      showDriver={show === 'driver'}
    />
  );
}
