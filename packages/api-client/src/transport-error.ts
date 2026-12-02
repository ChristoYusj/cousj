// A fault on the way to the server (05 §4.4, §7.4): the app's own codes `timeout`, `network` and
// `edge_blocked`, told apart before an answer is read as an RPC error. supabase-js (postgrest-js) resolves every
// one of them, never rejects: a fetch that fails or is aborted comes back with status 0, and a body that is not
// JSON comes back as `{ message: <the body> }`. A filter in front of the API answers with its JSON 403
// `{ "code": "edge_blocked", "support_id": … }` (one with `support_id` alone counts too: our server never sends
// that key) or with an HTML page, often at 200 OK (01 §7.4). Only the status and a plain support ID are kept,
// never the body (05 §4.4: the report holds no body).

export type TransportErrorCode = 'network' | 'timeout' | 'edge_blocked';

/** A transport fault, in the shape of a parsed RPC error so a screen reads both alike. */
export interface TransportError {
  code: TransportErrorCode;
  /** edge_blocked's support ID, when the filter gave a plain one. */
  params: { supportId?: string };
  hint: null;
  /** The HTTP status, 0 when no answer came: the error report carries it (05 §4.4). */
  status: number;
}

// lib/errors.ts shows only such an ID; one that is not plain is left out here already.
const SUPPORT_ID = /^[A-Za-z0-9-]{1,64}$/;

// A block page is short; reading only its start keeps the scan of a large answer cheap.
const PAGE_SCAN = 16 * 1024;

// "Your support ID is: 1234…", the wording of F5's default page and its kind. The ID holds a digit, so the
// word "is" is never taken for it.
const PAGE_SUPPORT_ID =
  /support id(?: is)?:? ?(?=[A-Za-z-]{0,63}[0-9])([A-Za-z0-9-]{1,64})(?![A-Za-z0-9-])/i;

function blocked(status: number, supportId: string | undefined): TransportError {
  return {
    code: 'edge_blocked',
    params: supportId === undefined ? {} : { supportId },
    hint: null,
    status,
  };
}

/** The support ID in a page's text, tags and line breaks aside. */
function pageSupportId(page: string): string | undefined {
  const text = page
    .slice(0, PAGE_SCAN)
    .replace(/<[^<>]*>/g, ' ')
    .replace(/\s+/g, ' ');
  return PAGE_SUPPORT_ID.exec(text)?.[1];
}

/** postgrest-js's form of a body that is not JSON: an object with `message` alone. */
function bodyOnly(error: object): string | null {
  const keys = Object.keys(error);
  const { message } = error as { message?: unknown };
  return keys.length === 1 && keys[0] === 'message' && typeof message === 'string' ? message : null;
}

/** The transport fault behind a call's error, or null when the error is the server's own. Never throws. */
export function transportError(
  error: unknown,
  status: number,
  signal: AbortSignal,
): TransportError | null {
  // No answer came: the caller's signal ended the call (its time limit), or the fetch failed.
  if (status === 0) {
    return { code: signal.aborted ? 'timeout' : 'network', params: {}, hint: null, status };
  }
  if (typeof error !== 'object' || error === null) return null;
  const { code, support_id: supportId } = error as { code?: unknown; support_id?: unknown };
  if (code === 'edge_blocked' || Object.hasOwn(error, 'support_id')) {
    return blocked(
      status,
      typeof supportId === 'string' && SUPPORT_ID.test(supportId) ? supportId : undefined,
    );
  }
  const body = bodyOnly(error);
  if (body === null) return null;
  // At 2xx the body can only be one that is not JSON. On an error status a gateway's own JSON
  // `{ "message": … }` (a refused key) looks the same, so there only a page counts: it starts with markup.
  if ((status >= 200 && status < 300) || /^\s*</.test(body)) {
    return blocked(status, pageSupportId(body));
  }
  return null;
}
