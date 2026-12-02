// The first run's two reads (B24; 09 §2.6: every answer is parsed with @cousj/schemas before the app sees it):
// get_my_account_state(), which the boot runner routes on (05 §6.1), and get_legal_document(kind), the texts of
// M06 and M66. Each is one call under the caller's abort signal. A server error comes back as the parsed RPC
// error (03 §1.3), so the caller can tell account_inactive or not_found from a fault; a malformed answer is
// the `unknown` error and carries nothing of what the server sent. A call that rejects is not caught.
import { describe, expect, it } from 'vitest';
import {
  createClient,
  getLegalDocument,
  getMyAccountState,
  type AccountStateClient,
  type Database,
  type LegalDocumentClient,
} from '../index.ts';

const state = {
  status: 'active',
  suspended_until: null,
  status_changed_at: '2026-11-28T09:00:00+00:00',
  onboarded: false,
  onboarded_at: null,
  age_confirmed: false,
  documents_awaiting: [{ kind: 'charter', version: '1.0' }],
  driver_attested: false,
  roles: ['admin'],
  locale: 'en',
  accept_invites: true,
  deletion_requested_at: null,
};

const charter = {
  kind: 'charter',
  version: '1.0',
  title: 'Community charter',
  body_md: 'Be on time.',
  published_at: '2026-11-20T08:00:00+00:00',
};

type Answer = () => Promise<{ data: unknown; error: unknown }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: AccountStateClient & LegalDocumentClient = {
    rpc: call as AccountStateClient['rpc'] & LegalDocumentClient['rpc'],
  };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null });
const unknownError = { code: 'unknown', params: {}, hint: null };

describe('getMyAccountState', () => {
  it('calls get_my_account_state() once, with no argument, and parses the answer', async () => {
    const { client, calls } = rpcClient(ok(state));
    const result = await getMyAccountState(client, new AbortController().signal);
    expect(result.error).toBeNull();
    expect(result.data).toEqual({
      status: 'active',
      suspendedUntil: null,
      statusChangedAt: '2026-11-28T09:00:00+00:00',
      onboarded: false,
      onboardedAt: null,
      ageConfirmed: false,
      documentsAwaiting: [{ kind: 'charter', version: '1.0' }],
      driverAttested: false,
      locale: 'en',
      acceptInvites: true,
      deletionRequestedAt: null,
    });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'get_my_account_state', args: undefined },
    ]);
  });

  it("returns the server's error code, such as account_inactive for a member being deleted", async () => {
    const error = {
      code: 'PT403',
      message: 'account_inactive',
      details: '{"reason":"deleting"}',
      hint: 'errors.account_inactive',
    };
    const result = await getMyAccountState(
      rpcClient(() => Promise.resolve({ data: null, error })).client,
      new AbortController().signal,
    );
    expect(result).toEqual({
      data: null,
      error: {
        code: 'account_inactive',
        params: { reason: 'deleting' },
        hint: 'errors.account_inactive',
      },
    });
  });

  it('returns the unknown error on a malformed answer, and an error wins beside a good answer', async () => {
    const signal = new AbortController().signal;
    for (const data of [null, [], 'active', { ...state, status: 'deleting' }]) {
      expect(await getMyAccountState(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
    const result = await getMyAccountState(
      rpcClient(() => Promise.resolve({ data: state, error: { message: 'JWT expired' } })).client,
      signal,
    );
    expect(result).toEqual({ data: null, error: unknownError });
  });

  it("passes the caller's abort signal to the call, and lets its rejection through", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(
      () =>
        new Promise((_resolve, reject) => {
          calls[0]?.signal.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        }),
    );
    const pending = getMyAccountState(client, controller.signal);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.signal).toBe(controller.signal);
    controller.abort();
    await expect(pending).rejects.toThrow('aborted');
  });
});

describe('getLegalDocument', () => {
  it('calls get_legal_document(p_kind) once and parses the answer', async () => {
    const { client, calls } = rpcClient(ok(charter));
    const result = await getLegalDocument(client, 'charter', new AbortController().signal);
    expect(result).toEqual({
      data: {
        kind: 'charter',
        version: '1.0',
        title: 'Community charter',
        bodyMd: 'Be on time.',
        publishedAt: '2026-11-20T08:00:00+00:00',
      },
      error: null,
    });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'get_legal_document', args: { p_kind: 'charter' } },
    ]);
  });

  it('refuses an answer of another kind than the one asked for', async () => {
    const result = await getLegalDocument(
      rpcClient(ok({ ...charter, kind: 'privacy_notice' })).client,
      'charter',
      new AbortController().signal,
    );
    expect(result).toEqual({ data: null, error: unknownError });
  });

  it('returns not_found when no text of the kind is published, and the unknown error on a malformed answer', async () => {
    const signal = new AbortController().signal;
    const error = { code: 'PT404', message: 'not_found', details: null, hint: 'errors.not_found' };
    expect(
      await getLegalDocument(
        rpcClient(() => Promise.resolve({ data: null, error })).client,
        'privacy_notice',
        signal,
      ),
    ).toEqual({ data: null, error: { code: 'not_found', params: {}, hint: 'errors.not_found' } });
    expect(
      await getLegalDocument(rpcClient(ok({ ...charter, title: '' })).client, 'charter', signal),
    ).toEqual({ data: null, error: unknownError });
  });

  it("passes the caller's abort signal to the call", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok(charter));
    await getLegalDocument(client, 'licences', controller.signal);
    expect(calls[0]?.signal).toBe(controller.signal);
    expect(calls[0]?.args).toEqual({ p_kind: 'licences' });
  });
});

describe('the typed client', () => {
  it('fits both readers as it is (checked by tsc)', () => {
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const accountReader: AccountStateClient = client;
    const legalReader: LegalDocumentClient = client;
    expect(accountReader).toBe(client);
    expect(legalReader).toBe(client);
  });
});
