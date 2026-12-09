// safeFetch (design 08 §15.5; B15 part 3b): the one way an Edge Function calls out. No Edge Function fetches a
// URL a member supplied; each call names the origins its function may reach, and the answer must come back
// in time, unredirected, small and of the expected type. Runtime-agnostic (web fetch only).
//
// Plain HTTP is taken only for an internal origin the function lists: OSRM is `http://osrm:5000` on the
// private Docker network (01 AR-6, 16.1: internal traffic stays on that network), loopback for local runs,
// `host.docker.internal` and the reserved `.test` names of the tests (RFC 2606), as @cousj/push takes them.
// A public host in plain HTTP is a broken allowlist, refused whatever the URL.

/** 08 §15.5: a 5 s timeout. */
export const DEFAULT_TIMEOUT_MS = 5000;
/** The response size cap: 1 MiB, far over any routing or price answer the functions read. */
export const DEFAULT_MAX_BYTES = 1_048_576;

export type SafeFetchReason =
  | 'url'
  | 'scheme'
  | 'allowlist'
  | 'credentials'
  | 'host'
  | 'redirect'
  | 'timeout'
  | 'aborted'
  | 'network'
  | 'too_large'
  | 'content_type'
  | 'json'
  | 'options';

/** A refused call. It names the reason and the host only: a path or a query can hold a token or a place. */
export class SafeFetchError extends Error {
  override readonly name = 'SafeFetchError';
  readonly reason: SafeFetchReason;
  readonly host: string;

  constructor(reason: SafeFetchReason, host: string) {
    super(`safeFetch refused the call (${reason}): ${host}`);
    this.reason = reason;
    this.host = host;
  }
}

export interface SafeFetchOptions {
  /** The origins this function may reach, e.g. `https://api.mapbox.com` or `http://osrm:5000`. */
  allow: readonly string[];
  method?: 'GET' | 'POST';
  headers?: Record<string, string>;
  body?: string;
  /** Milliseconds, a positive whole number up to 2^31 - 1; 5,000 by default (08 §15.5). */
  timeoutMs?: number;
  /** Bytes, a positive whole number; 1 MiB by default. Any other limit is refused (`options`). */
  maxBytes?: number;
  /** The expected media type, `application/json` by default; any other is refused. */
  accept?: string;
  /** The caller's own abort, kept apart from the timeout. */
  signal?: AbortSignal;
  /** Injected in tests; the web fetch otherwise. */
  fetch?: typeof globalThis.fetch;
}

export interface SafeResponse {
  status: number;
  /** The media type, lower case, without its parameters. */
  contentType: string;
  body: Uint8Array;
  text(): string;
  /** The body parsed as JSON, or a `json` refusal. */
  json(): unknown;
}

const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]', 'host.docker.internal']);

/** A host that never leaves the machine or the private Docker network. */
function isInternal(hostname: string): boolean {
  return (
    LOOPBACK.has(hostname) ||
    /^[a-z0-9-]+$/.test(hostname) ||
    /^([a-z0-9-]+\.)+test$/.test(hostname)
  );
}

/** The allowlist as origins; an entry that is not a bare origin, or a public host in plain HTTP, breaks it. */
function origins(allow: readonly string[]): Set<string> | null {
  const out = new Set<string>();
  for (const entry of allow) {
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      return null;
    }
    if (url.origin !== entry) return null;
    if (url.protocol === 'http:' ? !isInternal(url.hostname) : url.protocol !== 'https:')
      return null;
    out.add(url.origin);
  }
  return out;
}

async function readCapped(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
  host: string,
): Promise<Uint8Array> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel();
      throw new SafeFetchError('too_large', host);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.byteLength;
  }
  return out;
}

const isLimit = (n: number): boolean => Number.isSafeInteger(n) && n > 0;

/** The longest delay a timer keeps in Node and Deno: a longer one fires after about 1 ms. */
const MAX_TIMER_MS = 2 ** 31 - 1;

/** Calls `input` under 08 §15.5's rules, or throws a SafeFetchError. */
export async function safeFetch(input: string, options: SafeFetchOptions): Promise<SafeResponse> {
  // A limit that is not a positive whole number would turn the cap off (NaN compares false) or the timeout
  // into nothing: our own mistake, refused before the URL is even read (review round 1, F4).
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!isLimit(maxBytes) || !isLimit(timeoutMs) || timeoutMs > MAX_TIMER_MS)
    throw new SafeFetchError('options', '');
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new SafeFetchError('url', '');
  }
  const host = url.host;
  if (url.protocol !== 'https:' && url.protocol !== 'http:')
    throw new SafeFetchError('scheme', host);
  const allowed = origins(options.allow);
  if (allowed === null) throw new SafeFetchError('allowlist', host);
  if (url.username !== '' || url.password !== '') throw new SafeFetchError('credentials', host);
  if (!allowed.has(url.origin)) throw new SafeFetchError('host', host);

  // The signals are combined before the timer starts: a signal that is not an AbortSignal is refused as
  // options, with no timer left running (review round 2, N2).
  const timeout = new AbortController();
  let signal: AbortSignal;
  try {
    signal =
      options.signal === undefined
        ? timeout.signal
        : AbortSignal.any([timeout.signal, options.signal]);
  } catch {
    throw new SafeFetchError('options', host);
  }
  const timer = setTimeout(() => {
    timeout.abort(new DOMException('safeFetch timeout', 'TimeoutError'));
  }, timeoutMs);
  const failed = (error: unknown): SafeFetchError => {
    if (error instanceof SafeFetchError) return error;
    if (timeout.signal.aborted) return new SafeFetchError('timeout', host);
    if (options.signal?.aborted === true) return new SafeFetchError('aborted', host);
    return new SafeFetchError('network', host);
  };
  try {
    const init: RequestInit = { method: options.method ?? 'GET', redirect: 'manual', signal };
    if (options.headers !== undefined) init.headers = options.headers;
    if (options.body !== undefined) init.body = options.body;
    const response = await (options.fetch ?? globalThis.fetch)(url.href, init);
    const refuse = async (reason: SafeFetchReason): Promise<never> => {
      await response.body?.cancel();
      throw new SafeFetchError(reason, host);
    };
    if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400))
      return await refuse('redirect');
    const declared = Number(response.headers.get('content-length') ?? '0');
    if (declared > maxBytes) return await refuse('too_large');
    const contentType =
      (response.headers.get('content-type') ?? '').split(';')[0]?.trim().toLowerCase() ?? '';
    if (contentType !== (options.accept ?? 'application/json').toLowerCase())
      return await refuse('content_type');
    const body =
      response.body === null ? new Uint8Array() : await readCapped(response.body, maxBytes, host);
    const text = (): string => new TextDecoder().decode(body);
    return {
      status: response.status,
      contentType,
      body,
      text,
      json: () => {
        try {
          return JSON.parse(text()) as unknown;
        } catch {
          throw new SafeFetchError('json', host);
        }
      },
    };
  } catch (error) {
    throw failed(error);
  } finally {
    clearTimeout(timer);
  }
}
