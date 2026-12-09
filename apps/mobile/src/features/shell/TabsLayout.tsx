// The `(tabs)` layout (05 §3.2, §3.3; ADR 0011): the app's tab bar fed with the tab counts. The signed-in
// shell is where push registers at each boot (05 §10.2 step 3; B25).
import { AppTabs } from '../../ui';
import { usePushRegistration } from '../notifications';
import { useTabCounts } from './useTabCounts';

export function TabsLayout() {
  usePushRegistration();
  return <AppTabs counts={useTabCounts()} />;
}
