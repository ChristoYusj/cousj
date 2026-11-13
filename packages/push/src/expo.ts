// ExpoPushProvider (design 01 AR-8, §10.1; B13b): Expo's push API at the configured base URL only, so tests
// and the local stack point it at the fake Expo Push server and nothing here names a real host. B13c sets the
// real URL with the student's credentials. With enhanced push security on (01 §10.3), the access token goes
// in the Authorization header. Nothing about a message (its token, text or data) is ever thrown or logged.
import {
  MAX_RECEIPTS,
  MAX_SEND,
  PushSendError,
  type PushMessage,
  type PushProvider,
  type PushReceipt,
  type PushTicket,
} from './provider.ts';

export interface ExpoPushOptions {
  /** The API base, for example `<host>/--/api/v2`: send is `<url>/push/send`, receipts `<url>/push/getReceipts`. */
  url: string;
  /** EXPO_ACCESS_TOKEN (enhanced push security); none for the fake server unless it asks for one. */
  accessToken?: string | undefined;
  fetch?: typeof fetch;
  /** Per request; 10 s by default. */
  timeoutMs?: number;
}

/**
 * The hosts plain http may reach (B13b round 1; 01 §4 row 6 is HTTPS, 08 A04 TLS everywhere): a loopback, the
 * local fake as the served runtime reaches it, and a reserved `.test` name (RFC 2606) of the unit tests.
 */
const CLEARTEXT_HOST =
  /^(?:127\.0\.0\.1|localhost|\[::1\]|host\.docker\.internal|[a-z0-9-]+(?:\.[a-z0-9-]+)*\.test)$/;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function isEntry(value: unknown, ok: (entry: Record<string, unknown>) => boolean): boolean {
  if (!isRecord(value)) return false;
  if (value['status'] === 'ok') return ok(value);
  return (
    value['status'] === 'error' && (value['details'] === undefined || isRecord(value['details']))
  );
}

export class ExpoPushProvider implements PushProvider {
  private readonly base: string;
  private readonly headers: Record<string, string>;
  private readonly fetcher: typeof fetch;
  private readonly timeoutMs: number;

  constructor(options: ExpoPushOptions) {
    let parsed: URL;
    try {
      parsed = new URL(options.url);
    } catch {
      throw new Error('ExpoPushProvider: the push URL is not a URL');
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      throw new Error('ExpoPushProvider: the push URL must be http(s)');
    }
    if (parsed.protocol === 'http:' && !CLEARTEXT_HOST.test(parsed.hostname)) {
      throw new Error('ExpoPushProvider: the push URL must be https outside a local host');
    }
    this.base = options.url.replace(/\/+$/, '');
    this.headers = {
      accept: 'application/json',
      'content-type': 'application/json',
      ...(options.accessToken === undefined || options.accessToken === ''
        ? {}
        : { authorization: `Bearer ${options.accessToken}` }),
    };
    this.fetcher = options.fetch ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  private async post(path: string, body: unknown): Promise<unknown> {
    let response: Response;
    try {
      response = await this.fetcher(`${this.base}${path}`, {
        method: 'POST',
        headers: this.headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new PushSendError('network', true);
    }
    if (!response.ok) {
      await response.body?.cancel();
      const status = response.status;
      throw new PushSendError(`http_${String(status)}`, status === 429 || status >= 500);
    }
    try {
      return await response.json();
    } catch {
      // A body cut off or not JSON: Expo may have accepted it, so this is the at-least-once case (03 §3.20).
      throw new PushSendError('network', true);
    }
  }

  async send(batch: readonly PushMessage[]): Promise<PushTicket[]> {
    if (batch.length === 0) return [];
    if (batch.length > MAX_SEND) throw new PushSendError('batch_too_large', false);
    const body = await this.post('/push/send', batch);
    const data = isRecord(body) ? body['data'] : undefined;
    if (
      !Array.isArray(data) ||
      data.length !== batch.length ||
      !data.every((ticket) => isEntry(ticket, (entry) => typeof entry['id'] === 'string'))
    ) {
      throw new PushSendError('malformed_response', true);
    }
    return data as PushTicket[];
  }

  async receipts(ids: readonly string[]): Promise<Record<string, PushReceipt>> {
    if (ids.length === 0) return {};
    if (ids.length > MAX_RECEIPTS) throw new PushSendError('batch_too_large', false);
    const body = await this.post('/push/getReceipts', { ids });
    const data = isRecord(body) ? body['data'] : undefined;
    if (!isRecord(data) || !Object.values(data).every((receipt) => isEntry(receipt, () => true))) {
      throw new PushSendError('malformed_response', true);
    }
    return data as Record<string, PushReceipt>;
  }
}
