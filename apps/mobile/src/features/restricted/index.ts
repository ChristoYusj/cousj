// The restricted feature's public API (05 §2: a feature is imported only through its index).
export { RestrictedRoute } from './screens/RestrictedRoute';
export { RestrictedScreen, type RestrictedScreenProps } from './screens/RestrictedScreen';
// The local sign-out (05 §6.1 step 3), until B08b's signOut replaces it: M15's Sign out calls it.
export { signOutHere } from './queries';
