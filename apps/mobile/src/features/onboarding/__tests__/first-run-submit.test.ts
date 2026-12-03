// What M06's Continue and M08's Confirm send (B24; 05 M06 S0-78, M08 S0-81; 03 §4.1): acceptFirstRun accepts
// each awaited text at the version M06 showed (the charter, then the privacy notice) and then confirms 18+;
// submitDriverStatements sends M08's statements. Each stops at the first error and hands it on as
// lib/errors.ts's AppError, so errorText words it. The caller owns the time limit: nothing is sent once its
// signal has aborted, between two writes too. Every write is a no-op on repeat, so a tap after a timeout sends
// everything again. An awaited text with no published version, or one not shown at the version awaited, is
// refused before anything is sent.
import type { AccountState, DriverAttestationClient, LegalDocument } from '@cousj/api-client';
import { errorText } from '../../../lib/errors';
import { acceptFirstRun, submitDriverStatements, type FirstRunClient } from '../first-run-submit';

type Answer = { data: unknown; error: unknown; status: number };
type Call = { name: string; args: unknown; signal: AbortSignal };
type Respond = (call: Call) => Promise<Answer>;

const CHARTER_V1 = 'charter@v1';
const PRIVACY_V1 = 'privacy_notice@v1';
const DRIVER_V1 = 'driver_licence_insurance@v1';
const VALID_UNTIL = '2027-12-02T10:00:00.123456+00:00';

const ok = (data: unknown): Answer => ({ data, error: null, status: 200 });
/** The server's refusal as postgrest-js hands it on (03 §1.3). */
const raised = (code: string, status: number, params: Record<string, unknown>): Answer => ({
  data: null,
  error: { code: `PT${String(status)}`, message: code, details: JSON.stringify(params) },
  status,
});
// postgrest-js's answer when the fetch fails or the signal ends it: status 0 and the error's message.
const noAnswer: Answer = {
  data: null,
  error: { message: 'TypeError: Network request failed' },
  status: 0,
};
// A network filter's JSON block (01 §7.4).
const blocked: Answer = {
  data: null,
  error: { code: 'edge_blocked', support_id: 'A1B2-3456' },
  status: 403,
};

/** A good answer for each write, as the migration builds it. */
function accepted({ name, args }: Call): Answer {
  if (name === 'accept_legal_document') {
    const { p_kind: kind, p_version: version } = args as { p_kind: string; p_version: string };
    return ok({ kind, version, onboarded: false });
  }
  if (name === 'confirm_age_18') return ok({ age_confirmed: true, onboarded: true });
  if (name === 'attest_driver') return ok({ driver_attested: true, valid_until: VALID_UNTIL });
  throw new Error(`unexpected ${name}`);
}

function fakeClient(respond: Respond = (call) => Promise.resolve(accepted(call))) {
  const calls: Call[] = [];
  const client: FirstRunClient & DriverAttestationClient = {
    rpc: (name: string, args?: unknown) => ({
      abortSignal: (signal: AbortSignal) => {
        const call = { name, args, signal };
        calls.push(call);
        return respond(call);
      },
    }),
  };
  return { client, calls };
}

/** One answer for the call named `name`; every other call is answered well. */
const failing =
  (name: string, answer: Answer): Respond =>
  (call) =>
    Promise.resolve(call.name === name ? answer : accepted(call));

const both: AccountState['documentsAwaiting'] = [
  { kind: 'privacy_notice', version: PRIVACY_V1 },
  { kind: 'charter', version: CHARTER_V1 },
];
/** The texts M06 showed, as get_legal_document read them. */
const shown: Pick<LegalDocument, 'kind' | 'version'>[] = [
  { kind: 'charter', version: CHARTER_V1 },
  { kind: 'privacy_notice', version: PRIVACY_V1 },
];

const signal = () => new AbortController().signal;
const names = (calls: Call[]) => calls.map((call) => call.name);

describe('acceptFirstRun (M06 Continue)', () => {
  it('accepts the charter, then the privacy notice, at their versions, then confirms 18+ under the one signal', async () => {
    const { client, calls } = fakeClient();
    const limit = signal();
    expect(await acceptFirstRun(client, both, shown, limit)).toEqual({
      ok: true,
      ageConfirmation: { ageConfirmed: true, onboarded: true },
    });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'accept_legal_document', args: { p_kind: 'charter', p_version: CHARTER_V1 } },
      { name: 'accept_legal_document', args: { p_kind: 'privacy_notice', p_version: PRIVACY_V1 } },
      { name: 'confirm_age_18', args: { p_is_adult: true } },
    ]);
    for (const call of calls) expect(call.signal).toBe(limit);
  });

  it('goes straight to confirm_age_18 when no text awaits', async () => {
    const { client, calls } = fakeClient();
    expect(await acceptFirstRun(client, [], shown, signal())).toEqual({
      ok: true,
      ageConfirmation: { ageConfirmed: true, onboarded: true },
    });
    expect(names(calls)).toEqual(['confirm_age_18']);
  });

  it('refuses a text with no published version before sending anything', async () => {
    const { client, calls } = fakeClient();
    const result = await acceptFirstRun(
      client,
      [
        { kind: 'charter', version: CHARTER_V1 },
        { kind: 'privacy_notice', version: null },
      ],
      shown,
      signal(),
    );
    expect(result).toEqual({ ok: false, error: { code: 'invalid_state', params: {} } });
    expect(calls).toEqual([]);
    if (!result.ok) expect(errorText(result.error, 'ref').key).toBe('errors.invalid_state');
  });

  it('sends nothing once the signal has aborted', async () => {
    const { client, calls } = fakeClient();
    const controller = new AbortController();
    controller.abort();
    const result = await acceptFirstRun(client, both, shown, controller.signal);
    expect(result).toEqual({ ok: false, error: { code: 'timeout', params: {} } });
    expect(calls).toEqual([]);
  });

  // The aborted call is answered well (status 200), so the api-client's own `timeout` does not stop the run:
  // only acceptFirstRun's check between two writes can.
  it.each([
    { case: 'the charter', kind: 'charter', sent: ['accept_legal_document'] },
    {
      case: 'the last text, before confirm_age_18',
      kind: 'privacy_notice',
      sent: ['accept_legal_document', 'accept_legal_document'],
    },
  ])('sends nothing more once the signal aborts during $case', async ({ kind, sent }) => {
    const controller = new AbortController();
    const { client, calls } = fakeClient((call) => {
      const { p_kind: sentKind } = (call.args ?? {}) as { p_kind?: string };
      if (sentKind === kind) controller.abort();
      return Promise.resolve(accepted(call));
    });
    const result = await acceptFirstRun(client, both, shown, controller.signal);
    expect(result).toEqual({ ok: false, error: { code: 'timeout', params: {} } });
    expect(names(calls)).toEqual(sent);
  });

  it.each([
    {
      case: 'M06 showed a newer charter than the one awaited',
      awaiting: both,
      texts: [
        { kind: 'charter', version: 'charter@v2' },
        { kind: 'privacy_notice', version: PRIVACY_V1 },
      ],
    },
    {
      case: 'a newer privacy notice awaits than the one M06 showed',
      awaiting: [
        { kind: 'charter', version: CHARTER_V1 },
        { kind: 'privacy_notice', version: 'privacy_notice@v2' },
      ],
      texts: shown,
    },
    {
      case: 'M06 did not show an awaited text',
      awaiting: both,
      texts: [{ kind: 'charter', version: CHARTER_V1 }],
    },
  ] as {
    case: string;
    awaiting: AccountState['documentsAwaiting'];
    texts: Pick<LegalDocument, 'kind' | 'version'>[];
  }[])('refuses before sending anything when $case', async ({ awaiting, texts }) => {
    const { client, calls } = fakeClient();
    const result = await acceptFirstRun(client, awaiting, texts, signal());
    expect(result).toEqual({ ok: false, error: { code: 'invalid_state', params: {} } });
    expect(calls).toEqual([]);
    if (!result.ok) expect(errorText(result.error, 'ref').key).toBe('errors.invalid_state');
  });

  const failures: {
    case: string;
    at: string;
    answer: Answer;
    error: { code: string; params: Record<string, unknown> };
    sent: string[];
    key: string;
  }[] = [
    {
      case: "the server's invalid_input on a stale charter",
      at: 'accept_legal_document',
      answer: raised('invalid_input', 400, { field: 'version', rule: 'stale_version' }),
      error: { code: 'invalid_input', params: { field: 'version', rule: 'stale_version' } },
      sent: ['accept_legal_document'],
      key: 'errors.invalid_input',
    },
    {
      case: "the server's account_inactive on the 18+ confirmation",
      at: 'confirm_age_18',
      answer: raised('account_inactive', 403, { reason: 'deleting' }),
      error: { code: 'account_inactive', params: { reason: 'deleting' } },
      sent: ['accept_legal_document', 'accept_legal_document', 'confirm_age_18'],
      key: 'errors.account_inactive',
    },
    {
      case: 'no network on the first text',
      at: 'accept_legal_document',
      answer: noAnswer,
      error: { code: 'network', params: {} },
      sent: ['accept_legal_document'],
      key: 'errors.network',
    },
    {
      case: "a filter's block on the 18+ confirmation",
      at: 'confirm_age_18',
      answer: blocked,
      error: { code: 'edge_blocked', params: { supportId: 'A1B2-3456' } },
      sent: ['accept_legal_document', 'accept_legal_document', 'confirm_age_18'],
      key: 'errors.edge_blocked',
    },
  ];

  it.each(failures)('stops at the first error and hands it on: $case', async (failure) => {
    const { client, calls } = fakeClient(failing(failure.at, failure.answer));
    const result = await acceptFirstRun(client, both, shown, signal());
    expect(result).toMatchObject({ ok: false, error: failure.error });
    expect(names(calls)).toEqual(failure.sent);
    if (!result.ok) expect(errorText(result.error, 'ref').key).toBe(failure.key);
  });

  it('hands on a timeout as `timeout`, and a second tap with a new signal sends everything again', async () => {
    const first = new AbortController();
    let timedOut = false;
    const { client, calls } = fakeClient((call) => {
      const { p_kind: kind } = (call.args ?? {}) as { p_kind?: string };
      if (timedOut || kind !== 'privacy_notice') return Promise.resolve(accepted(call));
      // The caller's time limit ends the call: postgrest-js resolves it with status 0.
      timedOut = true;
      first.abort();
      return Promise.resolve(noAnswer);
    });
    const result = await acceptFirstRun(client, both, shown, first.signal);
    expect(result).toMatchObject({ ok: false, error: { code: 'timeout', params: {} } });
    if (!result.ok) expect(errorText(result.error, 'ref').key).toBe('errors.timeout');
    expect(names(calls)).toEqual(['accept_legal_document', 'accept_legal_document']);

    calls.length = 0;
    expect(await acceptFirstRun(client, both, shown, signal())).toEqual({
      ok: true,
      ageConfirmation: { ageConfirmed: true, onboarded: true },
    });
    expect(names(calls)).toEqual([
      'accept_legal_document',
      'accept_legal_document',
      'confirm_age_18',
    ]);
  });
});

describe('submitDriverStatements (M08 Confirm)', () => {
  const statements = { hasLicence: true, hasInsurance: true, version: DRIVER_V1 };

  it('sends the statements as given and hands on the attestation', async () => {
    const { client, calls } = fakeClient();
    const limit = signal();
    expect(await submitDriverStatements(client, statements, limit)).toEqual({
      ok: true,
      attestation: { driverAttested: true, validUntil: VALID_UNTIL },
    });
    expect(calls).toEqual([
      {
        name: 'attest_driver',
        args: { p_has_licence: true, p_has_insurance: true, p_version: DRIVER_V1 },
        signal: limit,
      },
    ]);
  });

  it('sends nothing once the signal has aborted', async () => {
    const { client, calls } = fakeClient();
    const controller = new AbortController();
    controller.abort();
    expect(await submitDriverStatements(client, statements, controller.signal)).toEqual({
      ok: false,
      error: { code: 'timeout', params: {} },
    });
    expect(calls).toEqual([]);
  });

  it("hands on the server's invalid_input and a fault on the way as AppErrors", async () => {
    const stale = raised('invalid_input', 400, { field: 'version', rule: 'stale_version' });
    const refused = await submitDriverStatements(
      fakeClient(failing('attest_driver', stale)).client,
      statements,
      signal(),
    );
    expect(refused).toMatchObject({
      ok: false,
      error: { code: 'invalid_input', params: { field: 'version', rule: 'stale_version' } },
    });
    if (!refused.ok) expect(errorText(refused.error, 'ref').key).toBe('errors.invalid_input');

    const offline = await submitDriverStatements(
      fakeClient(failing('attest_driver', noAnswer)).client,
      statements,
      signal(),
    );
    expect(offline).toMatchObject({ ok: false, error: { code: 'network', params: {} } });
  });

  it('succeeds on a second tap after a timeout (attest_driver is a no-op on repeat)', async () => {
    const first = new AbortController();
    let tries = 0;
    const { client, calls } = fakeClient((call) => {
      tries += 1;
      if (tries === 1) {
        first.abort();
        return Promise.resolve(noAnswer);
      }
      return Promise.resolve(accepted(call));
    });
    expect(await submitDriverStatements(client, statements, first.signal)).toMatchObject({
      ok: false,
      error: { code: 'timeout' },
    });
    expect(await submitDriverStatements(client, statements, signal())).toEqual({
      ok: true,
      attestation: { driverAttested: true, validUntil: VALID_UNTIL },
    });
    expect(names(calls)).toEqual(['attest_driver', 'attest_driver']);
  });
});
