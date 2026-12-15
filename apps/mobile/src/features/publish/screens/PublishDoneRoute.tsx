// M21 wired (05 M21, S0-103; B28 part 2b): what `(app)/publish/done.tsx` shows for the trip M20 published.
// Done opens the trip's page (M26); Add the return trip, after a trip to the campus, starts M16 again from the
// campus to the same point on the same day, the time empty (form.ts's returnTripForm). Find passengers waits
// for M28 (B32), and the notifications sheet over this page for B25. A weekly trip whose series made no date yet
// (a holiday, a clash; B29) has no trip page: Done opens the Trips tab.
import { useRouter } from 'expo-router';
import { returnTripForm } from '../form';
import { usePublishDraft } from '../PublishDraftProvider';
import { PublishedScreen } from './PublishedScreen';

export function PublishDoneRoute() {
  const router = useRouter();
  const { published, campuses, dispatch, setPublished } = usePublishDraft();
  if (published === null) return null;
  const { form, tripId } = published;
  const campus =
    campuses.status === 'ready'
      ? (campuses.campuses.find(({ id }) => id === form.campusId)?.short_name ?? '')
      : '';
  return (
    <PublishedScreen
      day={form.day}
      direction={form.direction}
      weekly={form.weekly}
      dayMade={tripId !== null}
      campus={campus}
      onAddReturn={() => {
        dispatch({ type: 'replace', form: returnTripForm(form) });
        setPublished(null);
        router.replace('/publish');
      }}
      onDone={() => router.replace(tripId === null ? '/trips' : `/trip/${tripId}`)}
    />
  );
}
