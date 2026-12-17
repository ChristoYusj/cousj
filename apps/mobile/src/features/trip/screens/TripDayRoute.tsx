// M36's route for the trip's driver (05 M36, §3.2 `(app)/trip/[tripId]/day.tsx`; B38): reads get_trip (useTrip) under
// 05 §4.4's 10 s, shows the driver's trip day, and reads the trip again after each tap (Start trip, « I'm here »,
// « Absent », Arrived). Navigate opens M37 (`trip/[tripId]/navigate`). Another member's view is part 2: a passenger,
// and a trip no read knows, go to the trip's page (M26), which says what there is to say. A failed read is an
// ErrorState with Try again. The clock ticks every 30 s (useNow), so a button opens without a tap.
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorText } from '../../../lib/errors';
import { useAppTheme } from '../../../theme/theme';
import { ErrorState } from '../../../ui';
import { useNow } from '../useNow';
import { useTrip } from '../useTrip';
import { useTripDayActions } from '../useTripDayActions';
import { TripDayScreen } from './TripDayScreen';

const REF = 'M36';

export function TripDayRoute() {
  const theme = useAppTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const { tripId = '' } = useLocalSearchParams<{ tripId?: string }>();
  const { query, refetch } = useTrip(tripId);
  const now = useNow();
  const actions = useTripDayActions(tripId, refetch);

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
          testID="tripday.error"
        />
      </View>
    );
  }
  if (query.status === 'notFound' || query.trip.relation !== 'driver') {
    return <Redirect href={`/trip/${tripId}`} />;
  }
  return (
    <TripDayScreen
      trip={query.trip}
      now={now}
      actions={actions}
      onBack={() => router.back()}
      onNavigate={() =>
        router.push({ pathname: '/trip/[tripId]/navigate', params: { tripId: query.trip.id } })
      }
    />
  );
}
