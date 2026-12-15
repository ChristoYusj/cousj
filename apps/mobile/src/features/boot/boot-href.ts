// The boot gate's routing (05 §3.1, §3.2; B24): the route each boot state lands on, and the paths each state
// may stay on. Stack.Protected has no redirectTo before SDK 58, so the gate falls through to the state's first
// allowed screen (05 §3.1). A path is what usePathname() gives: route groups do not show in it, so
// `/privacy/export` is (account)/privacy/export.tsx and `/legal/charter` is (public)/legal/[doc].tsx. A UX
// guard only: authorisation is always the server's (RLS and the RPCs' caller checks).
import type { BootState } from './boot-machine';

/** The route a state lands on; null for unreachable, which BootCover draws over any guarded route (#208). */
export function bootHref(state: BootState): string | null {
  switch (state.kind) {
    case 'signedOut':
      return '/welcome';
    case 'updateRequired':
      return '/update-required';
    case 'restricted':
      return '/restricted';
    case 'needsOnboarding':
      return '/charter';
    case 'active':
      return '/';
    case 'unreachable':
      return null;
  }
}

const within = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

/** auth/callback and (public): no guard (05 §3.1), so no boot state redirects or covers them. */
export const isUnguarded = (path: string) =>
  path === '/auth/callback' ||
  path.startsWith('/legal/') ||
  path === '/help' ||
  path === '/emergency';

/** The pages that belong to one state, so no other state may stay on them. */
const STATE_PAGES = ['/welcome', '/update-required', '/restricted', '/charter', '/about-you'];

/** True when `state` may stay on `path` (05 §3.1's guards). */
export function isAllowed(state: BootState, path: string): boolean {
  if (isUnguarded(path)) return true;
  switch (state.kind) {
    case 'signedOut':
      return path === '/welcome';
    case 'updateRequired':
      return path === '/update-required';
    case 'restricted':
      return path === '/restricted' || within(path, '/privacy');
    case 'needsOnboarding':
      return path === '/charter' || path === '/about-you';
    case 'active':
      return !STATE_PAGES.includes(path);
    case 'unreachable':
      return false;
  }
}
