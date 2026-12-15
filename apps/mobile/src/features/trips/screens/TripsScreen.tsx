// M12 My trips, the shell (05 §3.3, B25): the large title and 07 §5.11's Upcoming empty line, with Find a ride
// (M22 "Where to?", B30) and Offer a ride (M16, B28) under it (05 M12 States).
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TabShell } from '../../shell';

export function TripsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <TabShell
      title={t('trips.title')}
      screen="trips"
      page="background"
      empty={{
        icon: 'tab.trips',
        text: t('trips.empty'),
        primary: { label: t('common.findRide'), onPress: () => router.push('/find') },
        secondary: { label: t('common.offerRide'), onPress: () => router.push('/publish') },
      }}
    />
  );
}
