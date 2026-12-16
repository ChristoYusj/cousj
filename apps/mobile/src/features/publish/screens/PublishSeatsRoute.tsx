// M19 wired (05 M19; B28 part 2b): what `(app)/publish/seats.tsx` shows, the draft's seats; Next goes to M20.
import { useRouter } from 'expo-router';
import { usePublishDraft } from '../PublishDraftProvider';
import { PublishSeatsScreen } from './PublishSeatsScreen';

export function PublishSeatsRoute() {
  const router = useRouter();
  const { form, dispatch } = usePublishDraft();
  return (
    <PublishSeatsScreen
      form={form}
      dispatch={dispatch}
      onBack={() => router.back()}
      onNext={() => router.push('/publish/review')}
    />
  );
}
