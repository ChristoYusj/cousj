// The `(tabs)` layout (05 §3.2, §3.3; ADR 0011): the app's tab bar fed with the tab counts.
import { AppTabs } from '../../ui';
import { useTabCounts } from './useTabCounts';

export function TabsLayout() {
  return <AppTabs counts={useTabCounts()} />;
}
