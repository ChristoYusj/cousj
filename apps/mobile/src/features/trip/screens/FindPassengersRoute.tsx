// M28 wired (05 M28, §3.2 `(app)/trip/[tripId]/passengers.tsx`; B32 part M28-P3): the trip is read first and the
// pin search (rate-limited, 08 §14.2) starts only for the trip's own driver, so nobody else spends the limit.
// A trip that is not the caller's, another relation, a trip no longer scheduled (the pin search would refuse it
// with invalid_state), or a pin search that says not_found goes to the trip page,
// which says what that trip is for the caller ("no longer available" for a trip no read knows). A failed trip
// read is an ErrorState with Try again that reads the trip; a failed pin read is the sheet's own, whose Try
// again reads the pins once more. The pins are never read again on focus. Back goes to the trip page when there
// is no history (a notification or deep link).
import type { DriverTrip } from '@cousj/api-client';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../lib/errors';
import { useAppTheme } from '../../../theme/theme';
import { ErrorState } from '../../../ui';
import { usePassengerPins } from '../usePassengerPins';
import { useTrip } from '../useTrip';
import { FindPassengersScreen } from './FindPassengersScreen';

const REF = 'M28';

/** The driver's page: its hook lives here so the pin search starts only once the trip is known to be the caller's. */
function DriverPins({
  trip,
  onBack,
  onHelp,
}: {
  trip: DriverTrip;
  onBack: () => void;
  onHelp: () => void;
}) {
  const { query, refetch } = usePassengerPins(trip.id);
  if (query.status === 'notFound') return <Redirect href={`/trip/${trip.id}`} />;
  return (
    <FindPassengersScreen
      trip={trip}
      query={query}
      onRetry={refetch}
      onBack={onBack}
      onHelp={onHelp}
    />
  );
}

export function FindPassengersRoute() {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { tripId = '' } = useLocalSearchParams<{ tripId?: string }>();
  const { query, refetch } = useTrip(tripId);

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
          testID="find-passengers.trip-error"
        />
      </View>
    );
  }
  if (
    query.status === 'notFound' ||
    query.trip.relation !== 'driver' ||
    query.trip.status !== 'scheduled'
  ) {
    return <Redirect href={`/trip/${tripId}`} />;
  }
  return (
    <DriverPins
      trip={query.trip}
      onBack={() => (router.canGoBack() ? router.back() : router.replace(`/trip/${tripId}`))}
      onHelp={() => router.push('/help')}
    />
  );
}
