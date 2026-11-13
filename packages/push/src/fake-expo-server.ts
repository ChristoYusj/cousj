// The fake Expo Push server (design 01 §10.1, BUILD-STEPS B13; B13b): Expo's two endpoints, `…/push/send`
// and `…/push/getReceipts`, as one web handler (Request → Response) that Deno.serve, a Node adapter or an
// injected fetch can serve. Tests script it: a whole request refused with 429 or 5xx, error tickets for some
// messages (a partial failure), DeviceNotRegistered for dead tokens, or a request accepted whose response is
// then lost. It records every delivery, so a test counts duplicates. Fictitious tokens only; it keeps
// everything in memory and talks to nothing.
import { DEAD_TOKEN, MAX_RECEIPTS, MAX_SEND, type PushMessage } from './provider.ts';

/** What the server does with one send request. */
export type FakeVerdict =
  | { kind: 'ok' }
  | { kind: 'http'; status: number }
  /** Error tickets at these message indexes (Expo's code), the other messages delivered. */
  | { kind: 'tickets'; errors: ReadonlyMap<number, string> }
  /** Delivered, then the response breaks off: the at-least-once case of 03 §3.20 step 5. */
  | { kind: 'lost' };

export interface Delivery {
  message: PushMessage;
  ticketId: string;
  /** performance.now() when it was delivered. */
  at: number;
}

export interface FakeExpoOptions {
  /** When set, a request without `Authorization: Bearer <token>` gets 401 (enhanced push security). */
  accessToken?: string;
  deadTokens?: Iterable<string>;
  /** Called for each valid send request, numbered from 1. Without it, every request is delivered. */
  decide?: (messages: readonly PushMessage[], request: number) => FakeVerdict;
}

export interface FakeExpoServer {
  readonly handle: (request: Request) => Promise<Response>;
  readonly deliveries: Delivery[];
  /** Valid send requests received, delivered or not. */
  readonly sendRequests: () => number;
  readonly deadTokens: Set<string>;
  /** Per ticket id, an error receipt code to give. */
  readonly receiptErrors: Map<string, string>;
  /** Ticket ids asked for through getReceipts. */
  readonly receiptLookups: string[];
}

/** register_push_token's form (B13a), so the fake takes every token the database holds (B13b round 1). */
const TOKEN = /^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{1,200}\]$/;
const json = (status: number, body: unknown): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const validation = (): Response => json(400, { errors: [{ code: 'VALIDATION_ERROR' }] });

function isMessage(value: unknown): value is PushMessage {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message['to'] === 'string' &&
    TOKEN.test(message['to']) &&
    typeof message['body'] === 'string' &&
    (message['data'] === undefined ||
      (typeof message['data'] === 'object' && message['data'] !== null))
  );
}

export function createFakeExpoServer(options: FakeExpoOptions = {}): FakeExpoServer {
  const deliveries: Delivery[] = [];
  const deadTokens = new Set(options.deadTokens ?? []);
  const receiptErrors = new Map<string, string>();
  const receiptLookups: string[] = [];
  const tokenOf = new Map<string, string>();
  let requests = 0;
  let nextId = 1;

  async function send(request: Request): Promise<Response> {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return validation();
    }
    if (!Array.isArray(body) || body.length === 0 || body.length > MAX_SEND) return validation();
    if (!body.every(isMessage)) return validation();
    const messages = body;
    requests += 1;
    const verdict = options.decide?.(messages, requests) ?? { kind: 'ok' };
    if (verdict.kind === 'http')
      return json(verdict.status, { errors: [{ code: 'FAKE_FAILURE' }] });
    const tickets = messages.map((message, index) => {
      const error = verdict.kind === 'tickets' ? verdict.errors.get(index) : undefined;
      if (error !== undefined) return { status: 'error', details: { error } };
      if (deadTokens.has(message.to)) return { status: 'error', details: { error: DEAD_TOKEN } };
      const ticketId = `fake-${String(nextId++).padStart(6, '0')}`;
      deliveries.push({ message, ticketId, at: performance.now() });
      tokenOf.set(ticketId, message.to);
      return { status: 'ok', id: ticketId };
    });
    if (verdict.kind === 'lost') {
      const broken = new ReadableStream({
        start(controller) {
          controller.error(new Error('the response was lost'));
        },
      });
      return new Response(broken, { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return json(200, { data: tickets });
  }

  async function receipts(request: Request): Promise<Response> {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return validation();
    }
    const ids = (body as { ids?: unknown } | null)?.ids;
    if (
      !Array.isArray(ids) ||
      ids.length > MAX_RECEIPTS ||
      !ids.every((id) => typeof id === 'string')
    ) {
      return validation();
    }
    const data: Record<string, unknown> = {};
    for (const id of ids) {
      receiptLookups.push(id);
      const token = tokenOf.get(id);
      if (token === undefined) continue; // Expo leaves out an id it does not know
      const error = receiptErrors.get(id) ?? (deadTokens.has(token) ? DEAD_TOKEN : undefined);
      data[id] = error === undefined ? { status: 'ok' } : { status: 'error', details: { error } };
    }
    return json(200, { data });
  }

  return {
    async handle(request: Request): Promise<Response> {
      if (request.method !== 'POST') return json(405, { errors: [{ code: 'METHOD' }] });
      if (
        options.accessToken !== undefined &&
        request.headers.get('authorization') !== `Bearer ${options.accessToken}`
      ) {
        return json(401, { errors: [{ code: 'UNAUTHORIZED' }] });
      }
      const path = new URL(request.url).pathname;
      if (path.endsWith('/push/send')) return send(request);
      if (path.endsWith('/push/getReceipts')) return receipts(request);
      return json(404, { errors: [{ code: 'NOT_FOUND' }] });
    },
    deliveries,
    sendRequests: () => requests,
    deadTokens,
    receiptErrors,
    receiptLookups,
  };
}
