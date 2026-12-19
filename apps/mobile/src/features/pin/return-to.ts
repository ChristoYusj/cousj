// M17's `returnTo` (05 M17 Route): after Confirm the picker goes to this path instead of plain back. Only the app's
// own paths count: one slash first, then plain path characters (no `%`: Expo Router reads `%2e` as `.`), a query allowed. No scheme, no host, no `//`, no
// `.` or `..` segment, and never the picker itself, however it is spelled: Expo Router drops `(group)` segments, so
// `/(app)/pin` is `/pin` (it would open again). Anything else is dropped and the picker goes back.
const OWN_PATH = /^\/(?!\/)[A-Za-z0-9_\-./()[\]=&?]{0,255}$/;

export function safeReturnTo(value: string | undefined): string | null {
  if (value === undefined || !OWN_PATH.test(value)) return null;
  const segments = (value.split('?')[0] ?? '')
    .split('/')
    .filter((segment) => segment !== '' && !/^\([^)]*\)$/.test(segment));
  if (segments.some((segment) => segment === '.' || segment === '..')) return null;
  return segments[0] === 'pin' ? null : value;
}
