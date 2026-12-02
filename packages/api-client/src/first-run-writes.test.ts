// The first run's three writes (B24; 03 §4.1; 05 M06, M08; 09 §2.6: every answer is parsed with @cousj/schemas
// before the app sees it): confirm_age_18, accept_legal_document and attest_driver. Each is one call under the
// caller's abort signal and returns what the reads return (first-run-reads.ts, the same settle): the parsed
// answer, or the server's parsed error (rpc-matrix.yaml's rule codes: invalid_input, account_inactive), or a
// fault on the way (timeout, network, edge_blocked), never both. An error wins beside a good answer; a
// malformed answer, or one for another text than the one accepted, is `unknown` and keeps nothing it sent.
import { describe, expect, it } from 'vitest';
import {
  acceptLegalDocument,
  attestDriver,
  confirmAge18,
  createClient,
  type AgeConfirmationClient,
  type Database,
  type DriverAttestationClient,
  type LegalAcceptanceClient,
  type RpcResult,
} from '../index.ts';

type Client = AgeConfirmationClient & LegalAcceptanceClient & DriverAttestationClient;
type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

/** One write, with what it sends, a good answer as the migration builds it, and how the server refuses it. */
interface Write {
  name: string;
  write: (client: Client, signal: AbortSignal) => Promise<RpcResult<unknown>>;
  args: Record<string, unknown>;
  answer: Record<string, unknown>;
  parsed: Record<string, unknown>;
  malformed: unknown[];
  refused: { field: string; rule: string };
  inactive: string;
}

const charterAccepted = { kind: 'charter', version: 'charter@v1', onboarded: true };
const attested = { driver_attested: true, valid_until: '2027-12-02T10:00:00.123456+00:00' };
const DRIVER_V1 = 'driver_licence_insurance@v1';

const writes: Write[] = [
  {
    name: 'confirm_age_18',
    write: (client, signal) => confirmAge18(client, signal),
    args: { p_is_adult: true },
    answer: { age_confirmed: true, onboarded: false },
    parsed: { ageConfirmed: true, onboarded: false },
    malformed: [null, [], 'ok', { age_confirmed: false, onboarded: true }, { onboarded: true }],
    refused: { field: 'is_adult', rule: 'must_be_adult' },
    inactive: 'deleting',
  },
  {
    name: 'accept_legal_document',
    write: (client, signal) => acceptLegalDocument(client, 'charter', 'charter@v1', signal),
    args: { p_kind: 'charter', p_version: 'charter@v1' },
    answer: charterAccepted,
    parsed: charterAccepted,
    // An answer for another text than the one accepted is a fault, never taken for it.
    malformed: [
      null,
      { ...charterAccepted, kind: 'privacy_notice' },
      { ...charterAccepted, version: 'charter@v0' },
      { ...charterAccepted, onboarded: 'yes' },
    ],
    refused: { field: 'version', rule: 'stale_version' },
    inactive: 'deleting',
  },
  {
    name: 'attest_driver',
    write: (client, signal) =>
      attestDriver(client, { hasLicence: true, hasInsurance: true, version: DRIVER_V1 }, signal),
    args: { p_has_licence: true, p_has_insurance: true, p_version: DRIVER_V1 },
    answer: attested,
    parsed: { driverAttested: true, validUntil: '2027-12-02T10:00:00.123456+00:00' },
    malformed: [
      null,
      { ...attested, driver_attested: false },
      { ...attested, valid_until: 'soon' },
    ],
    refused: { field: 'version', rule: 'stale_version' },
    inactive: 'onboarding_incomplete',
  },
];

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: Client = { rpc: call };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const raised = (code: string, status: number, params: object, data: unknown = null): Answer => {
  const error = { code: `PT${String(status)}`, message: code, details: JSON.stringify(params) };
  return () => Promise.resolve({ data, error: { ...error, hint: `errors.${code}` }, status });
};
const unknownError = { code: 'unknown', params: {}, hint: null };
const invalidInput = (params: object) => ({
  code: 'invalid_input',
  params,
  hint: 'errors.invalid_input',
});

// The real client, with a fetch that plays the server or a fault: what supabase-js really sends and hands back.
type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function realClient(fetch: Fetch) {
  return createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
}

const respond =
  (body: string, status: number, type: string): Fetch =>
  () =>
    Promise.resolve(new Response(body, { status, headers: { 'Content-Type': type } }));

describe.each(writes)('$name', (w) => {
  it("sends its arguments once, under the caller's signal, and parses the answer", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok(w.answer));
    expect(await w.write(client, controller.signal)).toEqual({ data: w.parsed, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: w.name, args: w.args },
    ]);
    expect(calls[0]?.signal).toBe(controller.signal);
  });

  it("returns the server's invalid_input and account_inactive with their values", async () => {
    const signal = new AbortController().signal;
    expect(
      await w.write(rpcClient(raised('invalid_input', 400, w.refused)).client, signal),
    ).toEqual({
      data: null,
      error: invalidInput(w.refused),
    });
    const reason = { reason: w.inactive };
    expect(
      await w.write(rpcClient(raised('account_inactive', 403, reason)).client, signal),
    ).toEqual({
      data: null,
      error: { code: 'account_inactive', params: reason, hint: 'errors.account_inactive' },
    });
  });

  it('returns the unknown error on a malformed answer, and an error wins beside a good answer', async () => {
    const signal = new AbortController().signal;
    for (const data of w.malformed) {
      expect(await w.write(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
    const both = raised('invalid_input', 400, w.refused, w.answer);
    expect(await w.write(rpcClient(both).client, signal)).toEqual({
      data: null,
      error: invalidInput(w.refused),
    });
  });

  it('goes through the real client as one POST of its arguments, and parses the answer', async () => {
    const sent: { path: string; method: string | undefined; body: unknown }[] = [];
    const server: Fetch = (input, init) => {
      const url = input instanceof Request ? input.url : input.toString();
      const raw = init?.body;
      const body = typeof raw === 'string' ? (JSON.parse(raw) as unknown) : null;
      sent.push({ path: new URL(url).pathname, method: init?.method, body });
      return respond(JSON.stringify(w.answer), 200, 'application/json')(input, init);
    };
    expect(await w.write(realClient(server), new AbortController().signal)).toEqual({
      data: w.parsed,
      error: null,
    });
    expect(sent).toEqual([{ path: `/rest/v1/rpc/${w.name}`, method: 'POST', body: w.args }]);
  });

  it('is timeout, network or edge_blocked on a fault on the way, through the real client', async () => {
    const controller = new AbortController();
    let started: () => void = () => undefined;
    const sent = new Promise<void>((resolve) => {
      started = resolve;
    });
    // A fetch that never answers until the caller's time limit ends it, as a stalled server does.
    const hanging: Fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('This operation was aborted', 'AbortError'));
        });
        started();
      });
    const pending = w.write(realClient(hanging), controller.signal);
    await sent;
    controller.abort();
    expect(await pending).toEqual({
      data: null,
      error: { code: 'timeout', params: {}, hint: null, status: 0 },
    });

    const signal = new AbortController().signal;
    const offline: Fetch = () => Promise.reject(new TypeError('Network request failed'));
    expect(await w.write(realClient(offline), signal)).toEqual({
      data: null,
      error: { code: 'network', params: {}, hint: null, status: 0 },
    });
    const block = '{"code":"edge_blocked","support_id":"a1b2-c3d4"}';
    expect(await w.write(realClient(respond(block, 403, 'application/json')), signal)).toEqual({
      data: null,
      error: { code: 'edge_blocked', params: { supportId: 'a1b2-c3d4' }, hint: null, status: 403 },
    });
    const page =
      '<html><body>The requested URL was rejected. Your support ID is: 123456</body></html>';
    const result = await w.write(realClient(respond(page, 200, 'text/html')), signal);
    expect(result).toEqual({
      data: null,
      error: { code: 'edge_blocked', params: { supportId: '123456' }, hint: null, status: 200 },
    });
    expect(JSON.stringify(result)).not.toContain('rejected');
  });
});

describe('attestDriver', () => {
  it('sends each statement as given, so the server refuses one that is not true', async () => {
    const refused = { field: 'has_licence', rule: 'must_be_true' };
    const { client, calls } = rpcClient(raised('invalid_input', 400, refused));
    const statements = { hasLicence: false, hasInsurance: true, version: DRIVER_V1 };
    expect(await attestDriver(client, statements, new AbortController().signal)).toEqual({
      data: null,
      error: invalidInput(refused),
    });
    expect(calls[0]?.args).toEqual({
      p_has_licence: false,
      p_has_insurance: true,
      p_version: DRIVER_V1,
    });
  });
});
