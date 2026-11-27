// The deep-link parser (design 05 §12): `<scheme>://<path>` in, a route of 05 §3.2 or a refusal out. A link
// only navigates, and it is untrusted input (a push's `data.url`, an inbox row's `deep_link`, any app on the
// phone), so:
// - only the build's own scheme (01 §7.3), written as we write it, and only the paths of 05 §12.1;
// - printable ASCII only, at most 500 characters (02's `notifications.deep_link`); a path holds only
//   `a-z`, `0-9`, `-` and `/`, so credentials, a host, a port, a dot or an encoded character is refused;
// - an id is a lower-case UUID v4; a parameter is one the path lists, once, with a listed value;
// - a URL that carries a token, in the query or the fragment, is refused whole.
// The sign-in callback is only named here: its `code` or `error` is read by `parseAuthCallback`
// (@cousj/schemas), never copied into the answer. Nothing here throws or logs, and a refusal carries
// nothing of the link.
import { z } from 'zod';

/** The URL scheme of the build (design 01 §7.3). */
export type LinkScheme = 'cousj' | 'cousj-staging' | 'cousj-dev';

/** The boxes of the Requests tab (05 §12.1). */
export type RequestsBox = 'to_answer' | 'sent' | 'history';

/** A route of 05 §3.2's route table with its parameters, as Expo Router takes it. */
export type LinkRoute =
  | { pathname: '/auth/callback' }
  | { pathname: '/trip/[tripId]'; params: { tripId: string } }
  | { pathname: '/trip/[tripId]/day'; params: { tripId: string } }
  | { pathname: '/trip/[tripId]/changes'; params: { tripId: string } }
  | { pathname: '/trip/[tripId]/wrap-up'; params: { tripId: string } }
  | { pathname: '/request/[requestId]'; params: { requestId: string } }
  | { pathname: '/ride-request/[id]'; params: { id: string } }
  | { pathname: '/series/[id]'; params: { id: string } }
  | { pathname: '/series-booking/[id]'; params: { id: string } }
  | { pathname: '/chat/[conversationId]'; params: { conversationId: string } }
  | { pathname: '/notifications' }
  | { pathname: '/requests'; params: { box: RequestsBox } }
  | { pathname: '/trips' }
  | { pathname: '/rate/[bookingId]'; params: { bookingId: string } }
  | { pathname: '/profile/ratings' }
  | { pathname: '/profile/vehicles' }
  | { pathname: '/wallet' }
  | { pathname: '/wallet/top-up/[topupId]'; params: { topupId: string } }
  | { pathname: '/wallet/withdraw/[withdrawalId]'; params: { withdrawalId: string } }
  | { pathname: '/privacy/export' }
  | { pathname: '/profile/reports' }
  | { pathname: '/restricted' }
  | { pathname: '/find/results'; params: { saved: string } };

/** Where a link or a notification leads. `unknown` and `invalid` carry nothing of the input. */
export type LinkResult =
  { kind: 'route'; route: LinkRoute } | { kind: 'unknown' } | { kind: 'invalid' };

const INVALID: LinkResult = { kind: 'invalid' };
const UNKNOWN: LinkResult = { kind: 'unknown' };

// 02 `notifications.deep_link`: `char_length(deep_link) <= 500`.
const MAX_LENGTH = 500;
// As in @cousj/schemas' auth-callback: a URL parser strips a raw TAB, LF or CR, so such a URL is refused whole.
const NOT_PRINTABLE_ASCII = /[^!-~]/;
const PATH = /^[a-z0-9/-]*$/;
const LOWER_CASE = /^[0-9a-f-]+$/;
const TOKEN_NAMES: ReadonlySet<string> = new Set([
  'access_token',
  'refresh_token',
  'id_token',
  'provider_token',
  'provider_refresh_token',
]);

const uuid = z.uuidv4();
const box = z.enum(['to_answer', 'sent', 'history']);

/** True for a lower-case UUID v4, the only id a link or a notification may carry. */
export function isLinkId(value: unknown): value is string {
  return typeof value === 'string' && LOWER_CASE.test(value) && uuid.safeParse(value).success;
}

/** True when a query or a fragment names a token, or holds a name that cannot be decoded. */
function carriesToken(part: string | null): boolean {
  if (part === null) return false;
  return part.split('&').some((pair) => {
    const at = pair.indexOf('=');
    try {
      return TOKEN_NAMES.has(decodeURIComponent(at === -1 ? pair : pair.slice(0, at)));
    } catch {
      return true;
    }
  });
}

const ID = ':id';

interface Rule {
  /** The path's segments; `ID` stands for the one id. */
  path: readonly string[];
  /** The one parameter the path takes, and needs. */
  query?: 'box' | 'saved';
  /** The sign-in callback: its query and fragment are not read here. */
  unread?: true;
  /** The route, from the path's id and the parameter's value; null when the value is not a listed one. */
  to: (id: string, value: string) => LinkRoute | null;
}

// 05 §12.1, row by row.
const RULES: readonly Rule[] = [
  { path: ['auth', 'callback'], unread: true, to: () => ({ pathname: '/auth/callback' }) },
  { path: ['trip', ID], to: (tripId) => ({ pathname: '/trip/[tripId]', params: { tripId } }) },
  {
    path: ['trip', ID, 'day'],
    to: (tripId) => ({ pathname: '/trip/[tripId]/day', params: { tripId } }),
  },
  {
    path: ['trip', ID, 'changes'],
    to: (tripId) => ({ pathname: '/trip/[tripId]/changes', params: { tripId } }),
  },
  {
    path: ['trip', ID, 'wrap-up'],
    to: (tripId) => ({ pathname: '/trip/[tripId]/wrap-up', params: { tripId } }),
  },
  {
    path: ['request', ID],
    to: (requestId) => ({ pathname: '/request/[requestId]', params: { requestId } }),
  },
  { path: ['ride-request', ID], to: (id) => ({ pathname: '/ride-request/[id]', params: { id } }) },
  { path: ['series', ID], to: (id) => ({ pathname: '/series/[id]', params: { id } }) },
  {
    path: ['series-booking', ID],
    to: (id) => ({ pathname: '/series-booking/[id]', params: { id } }),
  },
  {
    path: ['chat', ID],
    to: (conversationId) => ({ pathname: '/chat/[conversationId]', params: { conversationId } }),
  },
  { path: ['notifications'], to: () => ({ pathname: '/notifications' }) },
  {
    path: ['requests'],
    query: 'box',
    to: (_id, value) => {
      const parsed = box.safeParse(value);
      return parsed.success ? { pathname: '/requests', params: { box: parsed.data } } : null;
    },
  },
  { path: ['trips'], to: () => ({ pathname: '/trips' }) },
  {
    path: ['rate', ID],
    to: (bookingId) => ({ pathname: '/rate/[bookingId]', params: { bookingId } }),
  },
  { path: ['profile', 'ratings'], to: () => ({ pathname: '/profile/ratings' }) },
  { path: ['wallet'], to: () => ({ pathname: '/wallet' }) },
  {
    path: ['wallet', 'top-up', ID],
    to: (topupId) => ({ pathname: '/wallet/top-up/[topupId]', params: { topupId } }),
  },
  {
    path: ['wallet', 'withdraw', ID],
    to: (withdrawalId) => ({
      pathname: '/wallet/withdraw/[withdrawalId]',
      params: { withdrawalId },
    }),
  },
  { path: ['privacy', 'export'], to: () => ({ pathname: '/privacy/export' }) },
  { path: ['profile', 'reports'], to: () => ({ pathname: '/profile/reports' }) },
  { path: ['restricted'], to: () => ({ pathname: '/restricted' }) },
  {
    path: ['find', 'results'],
    query: 'saved',
    to: (_id, saved) => (isLinkId(saved) ? { pathname: '/find/results', params: { saved } } : null),
  },
];

/** Never throws. `url` is whatever the phone handed over; `scheme` is this build's own (01 §7.3). */
export function parseLink(url: unknown, scheme: LinkScheme): LinkResult {
  if (typeof url !== 'string' || url.length > MAX_LENGTH || NOT_PRINTABLE_ASCII.test(url)) {
    return INVALID;
  }
  const prefix = `${scheme}://`;
  if (!url.startsWith(prefix)) return INVALID;

  const hashAt = url.indexOf('#');
  const head = hashAt === -1 ? url : url.slice(0, hashAt);
  const fragment = hashAt === -1 ? null : url.slice(hashAt + 1);
  const queryAt = head.indexOf('?');
  const path = head.slice(prefix.length, queryAt === -1 ? undefined : queryAt);
  const query = queryAt === -1 ? null : head.slice(queryAt + 1);

  if (carriesToken(query) || carriesToken(fragment)) return INVALID;
  if (!PATH.test(path)) return INVALID;

  const segments = path.split('/');
  const rule = RULES.find(
    (candidate) =>
      candidate.path.length === segments.length &&
      candidate.path.every((segment, at) => segment === ID || segment === segments[at]),
  );
  if (rule === undefined) return UNKNOWN;

  const idAt = rule.path.indexOf(ID);
  const id = idAt === -1 ? '' : segments[idAt];
  if (idAt !== -1 && !isLinkId(id)) return INVALID;

  let value = '';
  if (rule.unread !== true) {
    if (fragment !== null || (query === null) !== (rule.query === undefined)) return INVALID;
    if (rule.query !== undefined && query !== null) {
      const name = `${rule.query}=`;
      if (!query.startsWith(name)) return INVALID;
      value = query.slice(name.length);
    }
  }
  const route = rule.to(id ?? '', value);
  return route === null ? INVALID : { kind: 'route', route };
}
