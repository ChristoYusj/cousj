// The deep-link parser (design 05 §12). The types only for now: the parser comes with the next commit.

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

export function parseLink(_url: unknown, _scheme: LinkScheme): LinkResult {
  return { kind: 'unknown' };
}
