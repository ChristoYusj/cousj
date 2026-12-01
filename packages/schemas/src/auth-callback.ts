// The sign-in callback URL (08 §5.4 steps 4 and 6; 05 §6.1 step 5, M03): `<scheme>://auth/callback?code=…`
// after a sign-in, or `?error=…&error_description=…` after a refusal (GoTrue repeats an error in the
// fragment). The app reads only `code` or `error`:
// - a URL that carries a token, in the query or the fragment (the implicit style), is refused with the
//   generic error, even beside a code;
// - a URL with a pair whose name is empty or holds a character outside [A-Za-z0-9_.-] is invalid;
// - `access_denied` or `not_eligible` (B09's hooks) is a refused account; no reason goes further;
// - the code is read from the query only, once, and must look like a code.
// The answer holds the code only when it is `kind: 'code'`. Nothing here throws or logs, so the code, a token
// or the server's words never reach an error message.

/** What the callback URL says. */
export type AuthCallback =
  { kind: 'code'; code: string } | { kind: 'refused' } | { kind: 'error' } | { kind: 'invalid' };

const TOKEN_NAMES: ReadonlySet<string> = new Set([
  'access_token',
  'refresh_token',
  'id_token',
  'provider_token',
  'provider_refresh_token',
]);

// GoTrue's PKCE code is a UUID. Any short run of URL-unreserved characters passes, so a new code format does
// not break sign-in, while a space, a slash, a control character or an oversized value does not pass.
const CODE = /^[A-Za-z0-9._~-]{1,512}$/;

// A real callback URL is printable ASCII: anything else is percent-encoded. A URL parser strips a raw TAB, LF
// or CR, so `access<TAB>_token` would be `access_token` to it and another name here (review round 1); such
// a URL is refused whole.
const NOT_PRINTABLE_ASCII = /[^!-~]/;

// A pair's decoded name is a plain name or the URL is refused whole (issue #120). WHATWG URL reads
// `&=access_token=T` as an empty name, but a querystringify-style reader skips the leading `=` and reads a
// token (or, with `&=code=Y`, a second code); a name with any other character could be read apart the same way.
const PLAIN_NAME = /^[A-Za-z0-9_.-]+$/;

function decode(text: string): string | null {
  try {
    return decodeURIComponent(text.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

type Pair = [name: string | null, value: string];

/** The `name=value` pairs of a query or a fragment: the name decoded (null when it cannot be), the value raw. */
function pairs(part: string): Pair[] {
  return part
    .split('&')
    .filter((pair) => pair !== '')
    .map((pair): Pair => {
      const at = pair.indexOf('=');
      return at === -1 ? [decode(pair), ''] : [decode(pair.slice(0, at)), pair.slice(at + 1)];
    });
}

/** The decoded values of one name; a value that cannot be decoded is null. */
function named(from: Pair[], name: string): (string | null)[] {
  return from.filter(([key]) => key === name).map(([, value]) => decode(value));
}

/** Never throws; `url` is whatever the browser or a deep link handed over. */
export function parseAuthCallback(url: unknown): AuthCallback {
  if (typeof url !== 'string' || NOT_PRINTABLE_ASCII.test(url)) return { kind: 'invalid' };
  const hashAt = url.indexOf('#');
  const head = hashAt === -1 ? url : url.slice(0, hashAt);
  const queryAt = head.indexOf('?');
  const query = pairs(queryAt === -1 ? '' : head.slice(queryAt + 1));
  // One leading '?' of the fragment is dropped, as `URLSearchParams` and the deep-link parser drop it, so
  // `#?access_token=…` is the token it is. The query keeps it, as `url.searchParams` (supabase-js,
  // expo-linking) does: `??code=…` names `?code`, no code. apps/mobile/src/lib/links.ts drops it in both,
  // as it only checks tokens and routes.
  const fragment = hashAt === -1 ? '' : url.slice(hashAt + 1);
  const everywhere = [...query, ...pairs(fragment.startsWith('?') ? fragment.slice(1) : fragment)];

  if (everywhere.some(([name]) => name !== null && TOKEN_NAMES.has(name))) return { kind: 'error' };
  if (everywhere.some(([name]) => name === null || !PLAIN_NAME.test(name))) {
    return { kind: 'invalid' };
  }

  const errors = named(everywhere, 'error');
  if (
    errors.includes('access_denied') ||
    named(everywhere, 'error_description').includes('not_eligible')
  ) {
    return { kind: 'refused' };
  }
  if (errors.length > 0) return { kind: 'error' };

  const codes = named(query, 'code');
  const code = codes.length === 1 ? codes[0] : undefined;
  return typeof code === 'string' && CODE.test(code) ? { kind: 'code', code } : { kind: 'invalid' };
}
