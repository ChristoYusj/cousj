// The privacy centre's reads (B43; 09 §2.6: every answer is parsed with @cousj/schemas before the app sees it):
// list_my_consents(), M59's list. One call under the caller's abort signal; a server error comes back parsed
// (03 §1.3), a malformed answer is the `unknown` error.
import { describe, expect, it } from 'vitest';
import {
  listMyConsents,
  recordConsent,
  type ConsentChangeClient,
  type ConsentsClient,
} from '../index.ts';

const entry = {
  purpose: 'notifications',
  state: 'withdrawn',
  version: 'notifications@v1',
  at: '2026-12-01T08:00:00+00:00',
  current_version: 'notifications@v1',
  up_to_date: false,
};

function client(answer: { data: unknown; error: unknown; status: number }) {
  const calls: string[] = [];
  const fake: ConsentsClient = {
    rpc(name) {
      calls.push(name);
      return { abortSignal: () => Promise.resolve(answer) };
    },
  };
  return { fake, calls };
}

describe('listMyConsents', () => {
  it('calls list_my_consents() once and parses the answer', async () => {
    const { fake, calls } = client({ data: [entry], error: null, status: 200 });
    const result = await listMyConsents(fake, new AbortController().signal);
    expect(calls).toEqual(['list_my_consents']);
    expect(result).toEqual({
      data: [
        {
          purpose: 'notifications',
          state: 'withdrawn',
          version: 'notifications@v1',
          at: '2026-12-01T08:00:00+00:00',
          currentVersion: 'notifications@v1',
          upToDate: false,
        },
      ],
      error: null,
    });
  });

  it('returns the parsed server error, and `unknown` for a malformed answer', async () => {
    const refused = client({
      data: null,
      error: {
        code: 'PT403',
        message: 'account_inactive',
        details: '{"reason": "deleting"}',
        hint: 'errors.account_inactive',
      },
      status: 403,
    });
    expect((await listMyConsents(refused.fake, new AbortController().signal)).error).toMatchObject({
      code: 'account_inactive',
    });
    const malformed = client({ data: [{ ...entry, state: 'maybe' }], error: null, status: 200 });
    expect(await listMyConsents(malformed.fake, new AbortController().signal)).toEqual({
      data: null,
      error: { code: 'unknown', params: {}, hint: null },
    });
  });
});

// record_consent (B24, 03 §4.1), as M59 withdraws a consent: the version is the one the grant named.
describe('recordConsent', () => {
  it('sends the purpose, the version and the action, and parses the answer', async () => {
    const calls: { name: string; args: unknown }[] = [];
    const fake: ConsentChangeClient = {
      rpc(name, args) {
        calls.push({ name, args });
        return {
          abortSignal: () =>
            Promise.resolve({
              data: { purpose: 'location_pin', action: 'withdraw', recorded: true },
              error: null,
              status: 200,
            }),
        };
      },
    };
    const result = await recordConsent(
      fake,
      { purpose: 'location_pin', version: 'location_pin@v1', action: 'withdraw' },
      new AbortController().signal,
    );
    expect(calls).toEqual([
      {
        name: 'record_consent',
        args: {
          p_purpose: 'location_pin',
          p_text_version: 'location_pin@v1',
          p_action: 'withdraw',
        },
      },
    ]);
    expect(result).toEqual({
      data: { purpose: 'location_pin', action: 'withdraw', recorded: true },
      error: null,
    });
  });

  it('an answer for another purpose or action is a fault, never taken for it', async () => {
    const fake: ConsentChangeClient = {
      rpc: () => ({
        abortSignal: () =>
          Promise.resolve({
            data: { purpose: 'notifications', action: 'withdraw', recorded: true },
            error: null,
            status: 200,
          }),
      }),
    };
    const result = await recordConsent(
      fake,
      { purpose: 'live_location', version: 'live_location@v2', action: 'withdraw' },
      new AbortController().signal,
    );
    expect(result.error).toEqual({ code: 'unknown', params: {}, hint: null });
  });
});
