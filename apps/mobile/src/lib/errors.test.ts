import en from '@cousj/i18n/en.json';
import { RPC_ERROR_CODES, parseRpcError, type RpcErrorCode } from '@cousj/schemas';
import { CLIENT_ERROR_CODES, errorText, newErrorRef } from './errors';

const catalogue: Record<string, string> = en;
const REF = 'K7M2QX';

/** The server codes with a sentence of their own today, and that sentence's key (05 §4.4). */
const SERVER_KEYS: Partial<Record<RpcErrorCode, string>> = {
  account_inactive: 'errors.account_inactive',
  driver_attestation_required: 'errors.driver_attestation_required',
  forbidden: 'errors.forbidden',
  invalid_input: 'errors.invalid_input',
  not_found: 'errors.not_found',
  rate_limited: 'errors.rate_limited',
};

/**
 * The server codes with no sentence in the app yet: the console's own codes (its catalogue comes with the
 * console) and the codes no RPC of the app can raise today. They read as `errors.unknown`.
 */
const NO_SENTENCE_YET: RpcErrorCode[] = [
  'already_has_role',
  'idempotency_key_reused',
  'invalid_state',
  'last_admin',
  'reason_required',
  'reauth_required',
  'self_action_forbidden',
  'target_not_active',
];

describe('errorText: a code becomes an i18n key and its parameters (05 §4.4)', () => {
  it.each(Object.entries(SERVER_KEYS))('maps the server code %s to %s', (code, key) => {
    expect(errorText({ code: code as RpcErrorCode, params: {} }, REF).key).toBe(key);
  });

  it.each(NO_SENTENCE_YET)('shows %s, which has no sentence yet, as errors.unknown', (code) => {
    expect(errorText({ code, params: {} }, REF)).toEqual({
      key: 'errors.unknown',
      params: { ref: REF },
    });
  });

  it('knows every code of the server catalogue, with a sentence or without', () => {
    expect([...Object.keys(SERVER_KEYS), ...NO_SENTENCE_YET].sort()).toEqual(
      [...RPC_ERROR_CODES].sort(),
    );
  });

  it.each([
    ['not_eligible', 'errors.not_eligible'],
    ['auth.cancelled', 'errors.auth.cancelled'],
    ['auth.session_expired', 'errors.auth.session_expired'],
    ['network', 'errors.network'],
    ['timeout', 'errors.timeout'],
  ] as const)('maps the client code %s to %s, with no parameter', (code, key) => {
    expect(errorText({ code }, REF)).toEqual({ key, params: {} });
  });

  it('maps every code and every case to a key of en.json', () => {
    const errors = [
      ...RPC_ERROR_CODES.map((code) => ({ code, params: {} })),
      ...CLIENT_ERROR_CODES.map((code) => ({ code })),
      { code: 'edge_blocked' as const, params: { supportId: '1234567890' } },
      { code: 'unknown' as const, params: {} },
    ];
    for (const error of errors) {
      expect(Object.keys(catalogue)).toContain(errorText(error, REF).key);
    }
  });

  it('reaches every errors.* key of en.json', () => {
    const reached = new Set<string>([
      ...RPC_ERROR_CODES.map((code) => errorText({ code, params: {} }, REF).key),
      ...CLIENT_ERROR_CODES.map((code) => errorText({ code }, REF).key),
      errorText({ code: 'edge_blocked', params: { supportId: '1234567890' } }, REF).key,
    ]);
    const keys = Object.keys(catalogue).filter((key) => key.startsWith('errors.'));
    expect(keys.length).toBeGreaterThan(0);
    expect(keys.filter((key) => !reached.has(key))).toEqual([]);
  });
});

describe('errorText: the parameters', () => {
  it("passes the detail's texts and numbers on, as the server sent them", () => {
    const parsed = parseRpcError({
      code: 'PT429',
      message: 'rate_limited',
      details: '{"limit": 10, "retry_after_s": 42}',
      hint: 'errors.rate_limited',
    });
    expect(errorText(parsed, REF)).toEqual({
      key: 'errors.rate_limited',
      params: { limit: 10, retry_after_s: 42 },
    });
  });

  it('drops a detail value that is neither a text nor a number', () => {
    expect(
      errorText(
        { code: 'invalid_input', params: { field: 'token', nested: { a: 1 }, on: true } },
        REF,
      ).params,
    ).toEqual({ field: 'token' });
  });

  it("keeps the code's own key for a reason or a rule that has no sentence of its own", () => {
    expect(errorText({ code: 'account_inactive', params: { reason: 'deleting' } }, REF)).toEqual({
      key: 'errors.account_inactive',
      params: { reason: 'deleting' },
    });
    expect(
      errorText({ code: 'invalid_input', params: { field: 'token', rule: 'format' } }, REF).key,
    ).toBe('errors.invalid_input');
    // A rule named like a property every object has is still only a rule.
    expect(errorText({ code: 'invalid_input', params: { rule: 'constructor' } }, REF).key).toBe(
      'errors.invalid_input',
    );
  });
});

describe('errorText: unknown', () => {
  it('gives errors.unknown with the reference, and nothing of what the server sent', () => {
    const parsed = parseRpcError({
      code: '23505',
      message: 'duplicate key value violates unique constraint "profiles_pkey"',
      details: 'Key (user_id)=(00000000-0000-4000-8000-000000000001) already exists.',
    });
    expect(errorText(parsed, REF)).toEqual({ key: 'errors.unknown', params: { ref: REF } });
    expect(
      errorText({ code: 'unknown', params: { ref: 'theirs', table: 'x' } }, REF).params,
    ).toEqual({ ref: REF });
  });

  it('treats a code it has never seen as unknown', () => {
    expect(errorText({ code: 'trip_full', params: {} } as never, REF)).toEqual({
      key: 'errors.unknown',
      params: { ref: REF },
    });
    expect(errorText({ code: 'toString', params: {} } as never, REF).key).toBe('errors.unknown');
  });

  it('makes a short reference when the caller has none', () => {
    const { params } = errorText({ code: 'unknown', params: {} });
    expect(params['ref']).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(newErrorRef()).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(new Set(Array.from({ length: 20 }, () => newErrorRef())).size).toBeGreaterThan(1);
  });

  it('has a sentence that shows the reference', () => {
    expect(catalogue['errors.unknown']).toContain('{{ref}}');
  });
});

describe('errorText: edge_blocked, an answer a network filter blocked (05 §4.4, ADD-SEC)', () => {
  it('shows the support ID when the block page gave one', () => {
    expect(
      errorText({ code: 'edge_blocked', params: { supportId: '18205860747014045721' } }, REF),
    ).toEqual({ key: 'errors.edge_blocked', params: { supportId: '18205860747014045721' } });
    expect(catalogue['errors.edge_blocked']).toContain('{{supportId}}');
  });

  it('uses the sentence without an ID when there is none', () => {
    expect(errorText({ code: 'edge_blocked' }, REF)).toEqual({
      key: 'errors.edge_blocked.no_id',
      params: {},
    });
    expect(errorText({ code: 'edge_blocked', params: {} }, REF).key).toBe(
      'errors.edge_blocked.no_id',
    );
    expect(catalogue['errors.edge_blocked.no_id']).not.toContain('{{');
  });

  it.each([
    { supportId: '', why: 'empty' },
    { supportId: '<b>1234</b>', why: 'markup from the block page' },
    { supportId: '1'.repeat(65), why: 'too long' },
    { supportId: 1234, why: 'not a text' },
  ])('refuses the support ID $supportId ($why): the page is not ours', ({ supportId }) => {
    expect(errorText({ code: 'edge_blocked', params: { supportId } }, REF)).toEqual({
      key: 'errors.edge_blocked.no_id',
      params: {},
    });
  });
});

describe('the sentences of the design (05 §4.4, S0-73, S0-76; docs/design/copy/en.draft.json)', () => {
  it.each([
    ['errors.not_eligible', "This account can't use CoUSJ."],
    ['errors.auth.cancelled', 'Sign-in was cancelled. You can try again.'],
    ['errors.auth.session_expired', 'Your session ended. Please sign in again.'],
    ['errors.network', 'No connection. Check your network and try again.'],
    ['errors.timeout', 'No connection. Check your network and try again.'],
    [
      'errors.edge_blocked',
      'Blocked by USJ network security. If this keeps happening, contact help with support ID {{supportId}}.',
    ],
    [
      'errors.edge_blocked.no_id',
      'Blocked by USJ network security. If this keeps happening, contact help.',
    ],
    ['errors.unknown', 'Something went wrong. Try again, or contact help with code {{ref}}.'],
    ['errors.driver_attestation_required', 'Confirm your licence and insurance to drive.'],
    ['errors.rate_limited', 'Too many actions in a short time. Try again in a minute.'],
    ['errors.not_found', "This trip isn't available."],
  ])('%s reads as designed', (key, sentence) => {
    expect(catalogue[key]).toBe(sentence);
  });
});
