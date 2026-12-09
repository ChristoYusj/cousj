// M12 My trips, the shell (05 §3.3, B25): the large title and 07 §5.11's Upcoming empty line.
import { useTranslation } from 'react-i18next';
import { TabShell } from '../../shell';

export function TripsScreen() {
  const { t } = useTranslation();
  return (
    <TabShell
      title={t('trips.title')}
      screen="trips"
      page="background"
      empty={{ icon: 'tab.trips', text: t('trips.empty') }}
    />
  );
}
