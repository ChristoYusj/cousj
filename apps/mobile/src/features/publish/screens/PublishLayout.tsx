// The publish stack (05 §3.2: `(app)/publish/_layout.tsx`, M16 to M21; B28 part 2b): its pages share one draft,
// which lives while the stack does (05 M16 Purpose).
import { Stack } from 'expo-router';
import { PublishDraftProvider } from '../PublishDraftProvider';

export function PublishLayout() {
  return (
    <PublishDraftProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </PublishDraftProvider>
  );
}
