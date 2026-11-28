// Test helper (B25): the native stack's header is a host component in Jest (react-native-screens'
// RNSScreenStackHeaderConfig) with no role or name, so tests read the props it is drawn from.
import { screen } from '@testing-library/react-native';

interface HostNode {
  type: string;
  props: Record<string, unknown>;
  children: (HostNode | string)[] | null;
}

/** The props of every native stack header on screen, outermost first. */
export function nativeHeaders(): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];
  const visit = (node: HostNode | HostNode[] | string | null): void => {
    if (node === null || typeof node === 'string') return;
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (node.type === 'RNSScreenStackHeaderConfig') found.push(node.props);
    (node.children ?? []).forEach(visit);
  };
  visit(screen.toJSON());
  return found;
}

/** The header that shows a title (the root stack's own header is hidden and titled by its route). */
export function nativeHeader(title: string): Record<string, unknown> | undefined {
  return nativeHeaders().find((props) => props.title === title);
}
