// M17's `returnTo` (05 M17 Route): after Confirm the picker goes to this path instead of plain back. Only the app's
// own paths count: one slash first, then plain path characters, a query allowed. No scheme, no host, no `//`, no
// `..`, and never the picker itself (it would open again). Anything else is dropped and the picker goes back.
const OWN_PATH = /^\/(?!\/)[A-Za-z0-9_\-./()[\]=&%?]{0,255}$/;

export function safeReturnTo(value: string | undefined): string | null {
  if (value === undefined || !OWN_PATH.test(value) || value.includes('..')) return null;
  const path = value.split('?')[0] ?? '';
  return path === '/pin' || path.startsWith('/pin/') ? null : value;
}
