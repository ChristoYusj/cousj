// The `(tabs)` layout (05 §3.2, §3.3; ADR 0011): the app's tab bar fed with the tab counts (B25). The signed-in
// shell is where push registers at each boot (05 §10.2 step 3; B25).
import { AppTabs } from '../../ui';
import { useBoot } from '../boot';
import { usePushOpen, usePushRegistration } from '../notifications';
import { useTabCounts } from './useTabCounts';

export function TabsLayout() {
  const { state } = useBoot();
  const active = state?.kind === 'active';
  usePushRegistration({ active });
  usePushOpen({ active });
  return <AppTabs counts={useTabCounts({ active })} />;
}
