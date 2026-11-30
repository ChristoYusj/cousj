// The deep-link parser (design 05 §12): a link only navigates, and it is untrusted input. Every id is
// fictitious. A raw TAB, LF or CR is written as an escape, never as a control byte in this file.
import { parseLink, type LinkResult, type LinkRoute, type LinkScheme } from './links';

const ID = '20000000-0000-4000-8000-000000000001';
const DEV: LinkScheme = 'cousj-dev';
const INVALID: LinkResult = { kind: 'invalid' };
const UNKNOWN: LinkResult = { kind: 'unknown' };

const dev = (rest: string): string => `cousj-dev://${rest}`;

describe('parseLink: the grammar of 05 §12.1', () => {
  const grammar: [path: string, route: LinkRoute][] = [
    ['auth/callback', { pathname: '/auth/callback' }],
    [`trip/${ID}`, { pathname: '/trip/[tripId]', params: { tripId: ID } }],
    [`trip/${ID}/day`, { pathname: '/trip/[tripId]/day', params: { tripId: ID } }],
    [`request/${ID}`, { pathname: '/request/[requestId]', params: { requestId: ID } }],
    [`chat/${ID}`, { pathname: '/chat/[conversationId]', params: { conversationId: ID } }],
    ['notifications', { pathname: '/notifications' }],
    ['requests?box=to_answer', { pathname: '/requests', params: { box: 'to_answer' } }],
    ['requests?box=sent', { pathname: '/requests', params: { box: 'sent' } }],
    ['requests?box=history', { pathname: '/requests', params: { box: 'history' } }],
    ['trips', { pathname: '/trips' }],
    [`rate/${ID}`, { pathname: '/rate/[bookingId]', params: { bookingId: ID } }],
    ['profile/ratings', { pathname: '/profile/ratings' }],
    ['wallet', { pathname: '/wallet' }],
    [`wallet/top-up/${ID}`, { pathname: '/wallet/top-up/[topupId]', params: { topupId: ID } }],
    [
      `wallet/withdraw/${ID}`,
      { pathname: '/wallet/withdraw/[withdrawalId]', params: { withdrawalId: ID } },
    ],
    ['privacy/export', { pathname: '/privacy/export' }],
    ['profile/reports', { pathname: '/profile/reports' }],
    ['restricted', { pathname: '/restricted' }],
    [`find/results?saved=${ID}`, { pathname: '/find/results', params: { saved: ID } }],
  ];

  it.each(grammar)('opens %s', (path, route) => {
    expect(parseLink(dev(path), DEV)).toStrictEqual({ kind: 'route', route });
  });

  it.each<[LinkScheme, LinkScheme[]]>([
    ['cousj', ['cousj-staging', 'cousj-dev']],
    ['cousj-staging', ['cousj', 'cousj-dev']],
    ['cousj-dev', ['cousj', 'cousj-staging']],
  ])('a %s build takes its own scheme and refuses the two others', (own, others) => {
    expect(parseLink(`${own}://trips`, own)).toStrictEqual({
      kind: 'route',
      route: { pathname: '/trips' },
    });
    for (const other of others) expect(parseLink(`${other}://trips`, own)).toStrictEqual(INVALID);
  });
});

describe('parseLink: the sign-in callback is named, never read', () => {
  it.each([
    'auth/callback?code=fictitious-code-1',
    'auth/callback?error=access_denied&error_description=not%20eligible#error=access_denied',
    // Plain names of every allowed kind, and empty pairs, are not refused (issue #120).
    'auth/callback?state=a.b-c_D9&code=fictitious-code-1&#x.y=z',
    'auth/callback?',
    // One leading '?' of a fragment is dropped, as parseAuthCallback drops it; its tests hold the same rows.
    `auth/callback?code=${ID}#?state=x`,
    `auth/callback?code=${ID}#?`,
  ])('%s gives the route with no parameter', (rest) => {
    const result = parseLink(dev(rest), DEV);
    expect(result).toStrictEqual({ kind: 'route', route: { pathname: '/auth/callback' } });
    expect(JSON.stringify(result)).not.toContain('fictitious-code-1');
  });

  it.each([
    ['a token in the query', 'auth/callback?access_token=fictitious'],
    ['a token beside a code', 'auth/callback?code=fictitious-code-1&refresh_token=fictitious'],
    ['a token in the fragment', 'auth/callback#id_token=fictitious'],
    ['a provider token', 'auth/callback?provider_token=fictitious'],
    ['a provider refresh token', 'auth/callback#provider_refresh_token=fictitious'],
    ['a token whose name is percent-encoded', 'auth/callback?access%5Ftoken=fictitious'],
    ['a parameter name that cannot be decoded', 'auth/callback?%E0%A4%A=1'],
    ['a raw TAB inside a token name, which a URL parser strips', 'auth/callback?access\t_token=1'],
    ['a raw LF inside a token name', 'auth/callback#refresh_\ntoken=1'],
    ['a token in a fragment that starts with "?"', 'auth/callback#?access_token=fictitious'],
    [
      'a token in a fragment that starts with "?", after a code',
      'auth/callback?code=fictitious-code-1#?access_token=fictitious',
    ],
    ['a token in a query that starts with "?"', 'auth/callback??refresh_token=fictitious'],
    ['a name that still starts with "?"', 'auth/callback#??access_token=fictitious'],
    [
      'a token in a fragment that starts with "?", after a UUID code',
      `auth/callback?code=${ID}#?access_token=fictitious`,
    ],
    // Issue #120: a querystringify-style reader (the `url-parse` regex `/([^=?#&]+)=?([^&]*)/g`) skips a
    // leading '=', so it reads these as a token or a second code; WHATWG URL reads an empty name.
    [
      'an empty name before a token',
      'auth/callback?code=fictitious-code-1&=access_token=fictitious',
    ],
    [
      'an empty name in the fragment',
      'auth/callback?code=fictitious-code-1#=access_token=fictitious',
    ],
    ['an empty name before a second code', 'auth/callback?code=fictitious-code-1&=code=fictitious'],
    ['two "=" before a token', 'auth/callback?code=fictitious-code-1&==access_token=fictitious'],
    ['an empty name alone', 'auth/callback?code=fictitious-code-1&='],
    ['an empty name first', 'auth/callback?=code=fictitious-code-1'],
    ['an empty name after a leading "?"', 'auth/callback#?=access_token=fictitious'],
    ['a name that decodes to start with "="', 'auth/callback?%3Daccess_token=fictitious'],
    ['a name with a space', 'auth/callback?code=fictitious-code-1&access+token=fictitious'],
    ['a name with an encoded space', 'auth/callback?access%20token=fictitious'],
    ['a name that decodes to end with "="', 'auth/callback?access_token%3D=fictitious'],
    ['a name with brackets', 'auth/callback?code=fictitious-code-1&st[ate]=abc'],
    ['a name that decodes to start with "#"', 'auth/callback#%23access_token=fictitious'],
  ])('refuses %s', (_title, rest) => {
    expect(parseLink(dev(rest), DEV)).toStrictEqual(INVALID);
  });
});

describe('parseLink: hostile input is invalid', () => {
  it.each<[string, unknown]>([
    ['null', null],
    ['a number', 42],
    ['an object', { url: dev('trips') }],
    ['an empty string', ''],
    ['an https link', `https://trip/${ID}`],
    ['an app path with no scheme', `/trip/${ID}`],
    ['a script scheme', 'javascript://trips'],
    ['a scheme that starts like ours', 'cousj-dev-evil://trips'],
    ['our scheme in capitals', 'COUSJ-DEV://trips'],
    ['our scheme with one slash', 'cousj-dev:/trips'],
    ['our scheme with no slash', 'cousj-dev:trips'],
    ['a leading space', ` ${dev('trips')}`],
    ['credentials', dev(`member:fictitious@trip/${ID}`)],
    ['a user name', dev(`member@trip/${ID}`)],
    ['a look-alike host with a dot', dev(`trip.evil.test/${ID}`)],
    ['a host before the path', dev(`evil.test/trip/${ID}`)],
    ['a port', dev(`trip:8080/${ID}`)],
    ['a path in capitals', dev('Trips')],
    ['an encoded slash', dev(`trip%2F${ID}`)],
    ['an encoded slash before a sub-page', dev(`trip/${ID}%2Fday`)],
    ['encoded dots', dev(`trip/%2e%2e/${ID}`)],
    ['dot segments', dev(`trip/../trip/${ID}`)],
    ['a back-slash', dev(`trip\\${ID}`)],
    ['a raw TAB', dev(`trip/\t${ID}`)],
    ['a raw LF', dev(`trip/${ID}\n`)],
    ['a raw CR', dev(`trip/${ID}\r/day`)],
    ['a NUL', dev(`trip/${ID}\u0000`)],
    ['a space', dev(`trip/ ${ID}`)],
    ['a non-ASCII letter', dev('tréps')],
    ['a right-to-left override', dev(`trip/‮${ID}`)],
    ['an id in capitals', dev(`trip/${ID.replace('2', 'A')}`)],
    ['a version 1 id', dev('trip/20000000-0000-1000-8000-000000000001')],
    ['an id with a wrong variant', dev('trip/20000000-0000-4000-c000-000000000001')],
    ['a short id', dev('trip/20000000-0000-4000-8000-00000000001')],
    ['an id with no hyphens', dev('trip/20000000000040008000000000000001')],
    ['a word for an id', dev('chat/undefined')],
    ['a number for an id', dev('request/1')],
    ['an extra parameter', dev(`trip/${ID}?seat=1`)],
    ['an empty query', dev(`trip/${ID}?`)],
    ['a fragment', dev(`trip/${ID}#day`)],
    ['a token on a page', dev(`trip/${ID}?access_token=fictitious`)],
    ['requests with no box', dev('requests')],
    ['a box outside the list', dev('requests?box=all')],
    ['an empty box', dev('requests?box=')],
    ['a box twice', dev('requests?box=sent&box=history')],
    ['a box and another parameter', dev('requests?box=sent&seat=1')],
    ['a box name in capitals', dev('requests?Box=sent')],
    ['an encoded box value', dev('requests?box=s%65nt')],
    ['a box and a fragment', dev('requests?box=sent#history')],
    ['results with no saved search', dev('find/results')],
    ['a saved search that is no id', dev('find/results?saved=1')],
    ['a saved search in capitals', dev(`find/results?saved=${ID.replace('2', 'A')}`)],
    ['a saved search twice', dev(`find/results?saved=${ID}&saved=${ID}`)],
    ['a link over 500 characters', dev(`auth/callback?code=${'a'.repeat(500)}`)],
    ['a very long link', dev(`trip/${ID}/${'day/'.repeat(100_000)}`)],
  ])('refuses %s', (_title, url) => {
    expect(parseLink(url, DEV)).toStrictEqual(INVALID);
  });

  it('answers with the kind only, so a refused link is never echoed', () => {
    const result = parseLink(dev(`trip/${ID}?access_token=fictitious-token`), DEV);
    expect(Object.keys(result)).toStrictEqual(['kind']);
  });
});

describe('parseLink: a well-formed link outside the grammar is unknown', () => {
  it.each([
    ['an unlisted page', 'settings'],
    ['a look-alike first segment', `trips/${ID}`],
    ['a digit for a letter', `tr1p/${ID}`],
    ['an unlisted sub-page', `trip/${ID}/edit`],
    ['an extra segment', `trip/${ID}/day/extra`],
    ['an id after a page that takes none', `notifications/${ID}`],
    ['a trailing slash', `trip/${ID}/`],
    ['a doubled slash', `trip//${ID}`],
    ['a third slash after the scheme', `/trip/${ID}`],
    ['a trip with no id', 'trip'],
    ['the cars page, which 05 §12.1 does not list', 'profile/vehicles'],
    ['nothing after the scheme', ''],
    // 05 §3.2's dated amendments: these screens are sheets with no route (S0-111, S0-116), or retired.
    ['the changes sheet, a sheet over M26 with no route (S0-111)', `trip/${ID}/changes`],
    ['the wrap-up sheet, a sheet over the trip with no route (S0-116)', `trip/${ID}/wrap-up`],
    ['the retired ride request page (S0-99)', `ride-request/${ID}`],
    ['the retired repeating trip page (S0-111)', `series/${ID}`],
    ['the retired weekly seat page (S0-111)', `series-booking/${ID}`],
  ])('%s', (_title, rest) => {
    expect(parseLink(dev(rest), DEV)).toStrictEqual(UNKNOWN);
  });

  it('the route type has none of the five paths 05 §3.2 retired', () => {
    // @ts-expect-error: no such route (S0-111)
    const changes: LinkRoute = { pathname: '/trip/[tripId]/changes', params: { tripId: ID } };
    // @ts-expect-error: no such route (S0-116)
    const wrapUp: LinkRoute = { pathname: '/trip/[tripId]/wrap-up', params: { tripId: ID } };
    // @ts-expect-error: no such route (S0-99)
    const rideRequest: LinkRoute = { pathname: '/ride-request/[id]', params: { id: ID } };
    // @ts-expect-error: no such route (S0-111)
    const series: LinkRoute = { pathname: '/series/[id]', params: { id: ID } };
    // @ts-expect-error: no such route (S0-111)
    const seat: LinkRoute = { pathname: '/series-booking/[id]', params: { id: ID } };
    expect([changes, wrapUp, rideRequest, series, seat]).toHaveLength(5);
  });
});
