// Until the boot flow exists, the app opens on the About stub (B04b).
import { Redirect } from 'expo-router';

export default function Index() {
  return <Redirect href="/settings/about" />;
}
