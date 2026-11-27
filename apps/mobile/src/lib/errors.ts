// Error codes → messages (05 §4.4; 03 §1.3 owns the server codes): a server code, as @cousj/schemas'
// parseRpcError answers it, or one of the app's own codes becomes the i18n key `errors.<code>[.<case>]` and
// the parameters of its sentence. A code with no sentence in the app (the console's codes, a code no RPC of
// the app raises yet, a code this build has never seen) reads as `errors.unknown` with a short reference and
// nothing of what the server sent. Each key is marked with tk(), so the i18n check sees it used.
import { tk } from '@cousj/i18n';
import type { RpcError, RpcErrorCode } from '@cousj/schemas';

/** The app's own codes (05 §4.4): the sign-in's outcomes, a failed fetch, an answer a network filter blocked. */
export const CLIENT_ERROR_CODES = [
  'not_eligible',
  'auth.cancelled',
  'auth.session_expired',
  'network',
  'timeout',
  'edge_blocked',
] as const;

export type ClientErrorCode = (typeof CLIENT_ERROR_CODES)[number];

/** What errorText reads: a parsed RPC error, or a client code with its values. */
export interface AppError {
  code: RpcError['code'] | ClientErrorCode;
  params?: Record<string, unknown>;
}

const UNKNOWN = tk('errors.unknown');

/** A code's sentence. A server code that is not here has none in the app yet. */
const KEYS = {
  account_inactive: tk('errors.account_inactive'),
  driver_attestation_required: tk('errors.driver_attestation_required'),
  forbidden: tk('errors.forbidden'),
  invalid_input: tk('errors.invalid_input'),
  not_found: tk('errors.not_found'),
  rate_limited: tk('errors.rate_limited'),
  not_eligible: tk('errors.not_eligible'),
  'auth.cancelled': tk('errors.auth.cancelled'),
  'auth.session_expired': tk('errors.auth.session_expired'),
  network: tk('errors.network'),
  timeout: tk('errors.timeout'),
  edge_blocked: tk('errors.edge_blocked'),
} as const satisfies Partial<Record<RpcErrorCode | ClientErrorCode, string>>;

/**
 * Where one code covers several cases, a case has its own sentence, `errors.<code>.<case>`: for a server
 * code the case is the detail's `reason` or `rule` (03 §1.3), and each such sentence comes with the screen
 * that words it (05 §4.4); until then every case of a code reads as the code's sentence. The one case today
 * is the app's own: a blocked answer that gave no support ID.
 */
const EDGE_BLOCKED_NO_ID = tk('errors.edge_blocked.no_id');

export type ErrorKey =
  typeof UNKNOWN | typeof EDGE_BLOCKED_NO_ID | (typeof KEYS)[keyof typeof KEYS];

export interface ErrorText {
  key: ErrorKey;
  /** The values the sentence shows. */
  params: Record<string, string | number>;
}

// No 0, 1, I or O: the reference is read aloud or typed to the help desk (05 §4.4 `unknown`).
const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** A short reference for one error: it says nothing of the error and identifies nobody. */
export function newErrorRef(): string {
  return Array.from(
    { length: 6 },
    () => REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)],
  ).join('');
}

// The support ID comes from a page that is not ours (a network filter's block page): digits, letters and
// dashes only, or it is not shown.
const SUPPORT_ID = /^[A-Za-z0-9-]{1,64}$/;

/** The detail's texts and numbers; nothing else is ever put in a sentence. */
function values(params: Record<string, unknown>): Record<string, string | number> {
  const kept: Record<string, string | number> = {};
  for (const [name, value] of Object.entries(params)) {
    if (typeof value === 'string' || typeof value === 'number') kept[name] = value;
  }
  return kept;
}

/**
 * The key and the parameters of an error's sentence. `ref` is the reference `errors.unknown` shows; the
 * caller gives its own when it also reports the error, so both carry the same one.
 */
export function errorText(error: AppError, ref: string = newErrorRef()): ErrorText {
  const params = error.params ?? {};
  if (error.code === 'edge_blocked') {
    const supportId = params['supportId'];
    return typeof supportId === 'string' && SUPPORT_ID.test(supportId)
      ? { key: KEYS.edge_blocked, params: { supportId } }
      : { key: EDGE_BLOCKED_NO_ID, params: {} };
  }
  // Only a code's own entry counts: "toString" is no code.
  const key = Object.hasOwn(KEYS, error.code) ? KEYS[error.code as keyof typeof KEYS] : undefined;
  return key === undefined ? { key: UNKNOWN, params: { ref } } : { key, params: values(params) };
}
