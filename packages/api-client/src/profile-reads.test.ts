// Two reads of B26 (02 §7.1; 05 M35, M44; 09 §2.6: every answer is parsed with @cousj/schemas before the app
// sees it): get_person_card(p_user_id), another member's card, and list_faculties(), M44's picker. Each is one
// call under the caller's abort signal and is settled as the first run's reads are (first-run-reads.ts): the
// parsed answer, the server's parsed error (not_found outside the ride context, account_inactive; 03 §1.3) or a
// fault on the way, never both; a malformed answer is the `unknown` error and keeps nothing the server sent.
import { describe, expect, it } from 'vitest';
import {
  createClient,
  getPersonCard,
  listFaculties,
  type Database,
  type FacultyListClient,
  type PersonCardClient,
} from '../index.ts';

const memberId = '5b000000-0000-4000-8000-000000000001';
const otherId = '5b000000-0000-4000-8000-000000000002';
const campusId = '0d000000-0000-4000-8000-000000000001';

// The shapes the migration builds (20261128120000_b26_profile.sql), with a fictitious persona and faculty.
const card = {
  id: memberId,
  first_name: 'Maya',
  last_name: 'Khoury',
  verified: true,
  faculty: { code: 'FTEST', name: 'Faculty of Testing' },
  is_demo: false,
};

const parsedCard = {
  id: memberId,
  firstName: 'Maya',
  lastName: 'Khoury',
  verified: true,
  faculty: { code: 'FTEST', name: 'Faculty of Testing' },
  isDemo: false,
};

// Out of code and name order on purpose: the client keeps the server's order (sort, then name), never re-sorts.
const faculties = [
  { code: 'PSG_IT', name: 'IT service', kind: 'service', campus_id: null },
  { code: 'FTEST', name: 'Faculty of Testing', kind: 'faculty', campus_id: campusId },
];

const parsedFaculties = [
  { code: 'PSG_IT', name: 'IT service', kind: 'service', campusId: null },
  { code: 'FTEST', name: 'Faculty of Testing', kind: 'faculty', campusId },
];

type Answer = () => Promise<{ data: unknown; error: unknown; status: number }>;

function rpcClient(answer: Answer) {
  const calls: { name: string; args: unknown; signal: AbortSignal }[] = [];
  const call = (name: string, args?: unknown) => ({
    abortSignal: (signal: AbortSignal) => {
      calls.push({ name, args, signal });
      return answer();
    },
  });
  const client: PersonCardClient & FacultyListClient = { rpc: call };
  return { client, calls };
}

const ok =
  (data: unknown): Answer =>
  () =>
    Promise.resolve({ data, error: null, status: 200 });
const failing =
  (error: unknown, status: number): Answer =>
  () =>
    Promise.resolve({ data: null, error, status });
const unknownError = { code: 'unknown', params: {}, hint: null };
const notFound = { code: 'PT404', message: 'not_found', details: null, hint: 'errors.not_found' };

describe('getPersonCard', () => {
  it('calls get_person_card with p_user_id only, and parses the answer', async () => {
    const { client, calls } = rpcClient(ok(card));
    const result = await getPersonCard(client, memberId, new AbortController().signal);
    expect(result).toEqual({ data: parsedCard, error: null });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'get_person_card', args: { p_user_id: memberId } },
    ]);
  });

  it('drops any key beyond the card, and keeps the mark only as the boolean verified', async () => {
    const extra = {
      ...card,
      email: 'maya.khoury@student.cousj.test',
      home_campus_id: campusId,
      badge: 'student',
      role: 'student',
      verified_at: '2026-11-20T08:00:00+00:00',
    };
    const result = await getPersonCard(
      rpcClient(ok(extra)).client,
      memberId,
      new AbortController().signal,
    );
    expect(result).toEqual({ data: parsedCard, error: null });
    expect(JSON.stringify(result)).not.toMatch(/email|badge|role|verified_at|home_campus/);
    // A mark sent as a date, not a boolean, is a fault, never read as true.
    expect(
      await getPersonCard(
        rpcClient(ok({ ...card, verified: '2026-11-20T08:00:00+00:00' })).client,
        memberId,
        new AbortController().signal,
      ),
    ).toEqual({ data: null, error: unknownError });
  });

  it('returns the same not_found for a hidden member, a blocked one and an unknown id', async () => {
    const signal = new AbortController().signal;
    for (const id of [memberId, otherId, '00000000-0000-4000-8000-0000000000ff']) {
      expect(await getPersonCard(rpcClient(failing(notFound, 404)).client, id, signal)).toEqual({
        data: null,
        error: { code: 'not_found', params: {}, hint: 'errors.not_found' },
      });
    }
  });

  it('returns account_inactive to a caller who may not read, and an error wins beside a good answer', async () => {
    const signal = new AbortController().signal;
    const inactive = {
      code: 'PT403',
      message: 'account_inactive',
      details: '{"reason":"suspended"}',
      hint: 'errors.account_inactive',
    };
    expect(await getPersonCard(rpcClient(failing(inactive, 403)).client, memberId, signal)).toEqual(
      {
        data: null,
        error: {
          code: 'account_inactive',
          params: { reason: 'suspended' },
          hint: 'errors.account_inactive',
        },
      },
    );
    const both = rpcClient(() => Promise.resolve({ data: card, error: notFound, status: 404 }));
    expect(await getPersonCard(both.client, memberId, signal)).toEqual({
      data: null,
      error: { code: 'not_found', params: {}, hint: 'errors.not_found' },
    });
  });

  it('refuses a card of another member than the one asked for, and reads the id in any case', async () => {
    const signal = new AbortController().signal;
    expect(await getPersonCard(rpcClient(ok(card)).client, otherId, signal)).toEqual({
      data: null,
      error: unknownError,
    });
    const upper = '0D000000-0000-4000-8000-00000000000A';
    expect(
      await getPersonCard(
        rpcClient(ok({ ...card, id: upper.toLowerCase() })).client,
        upper,
        signal,
      ),
    ).toEqual({ data: { ...parsedCard, id: upper.toLowerCase() }, error: null });
  });

  it('returns the unknown error on a malformed answer', async () => {
    const signal = new AbortController().signal;
    for (const data of [null, [], 'Maya', { ...card, first_name: '' }, { ...card, verified: 1 }]) {
      expect(await getPersonCard(rpcClient(ok(data)).client, memberId, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
  });

  it("passes the caller's abort signal to the call", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok(card));
    await getPersonCard(client, memberId, controller.signal);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.signal).toBe(controller.signal);
  });
});

describe('listFaculties', () => {
  it('calls list_faculties() once, with no argument, and parses the list in order', async () => {
    const { client, calls } = rpcClient(ok(faculties));
    expect(await listFaculties(client, new AbortController().signal)).toEqual({
      data: parsedFaculties,
      error: null,
    });
    expect(calls.map(({ name, args }) => ({ name, args }))).toEqual([
      { name: 'list_faculties', args: undefined },
    ]);
  });

  it('reads an empty list as [], not as an error', async () => {
    expect(await listFaculties(rpcClient(ok([])).client, new AbortController().signal)).toEqual({
      data: [],
      error: null,
    });
  });

  it("returns the server's error, and the unknown error on a malformed answer", async () => {
    const signal = new AbortController().signal;
    const inactive = {
      code: 'PT403',
      message: 'account_inactive',
      details: null,
      hint: 'errors.account_inactive',
    };
    expect(await listFaculties(rpcClient(failing(inactive, 403)).client, signal)).toEqual({
      data: null,
      error: { code: 'account_inactive', params: {}, hint: 'errors.account_inactive' },
    });
    for (const data of [null, {}, [{ ...faculties[0], kind: 'department' }]]) {
      expect(await listFaculties(rpcClient(ok(data)).client, signal)).toEqual({
        data: null,
        error: unknownError,
      });
    }
  });

  it("passes the caller's abort signal to the call", async () => {
    const controller = new AbortController();
    const { client, calls } = rpcClient(ok(faculties));
    await listFaculties(client, controller.signal);
    expect(calls[0]?.signal).toBe(controller.signal);
  });
});

describe('the typed client', () => {
  it('fits both readers as it is (checked by tsc)', () => {
    const client = createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const cardReader: PersonCardClient = client;
    const facultyReader: FacultyListClient = client;
    expect(cardReader).toBe(client);
    expect(facultyReader).toBe(client);
  });
});

// The real client, with a fetch that answers: what supabase-js really sends and hands back.
type Fetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function realClient(fetch: Fetch) {
  return createClient<Database>('http://127.0.0.1:54321', 'publishable-key-placeholder', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
}

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('through the real client', () => {
  it('posts each call to its RPC with the arguments as the body, and parses the JSON answer', async () => {
    const sent: { url: string; body: unknown }[] = [];
    const answers: Record<string, unknown> = { get_person_card: card, list_faculties: faculties };
    const fetch: Fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input);
      const name = url.split('/rpc/')[1] ?? '';
      sent.push({
        url: name,
        body: JSON.parse(typeof init?.body === 'string' ? init.body : 'null'),
      });
      return Promise.resolve(json(answers[name], 200));
    };
    const client = realClient(fetch);
    const signal = new AbortController().signal;
    expect(await getPersonCard(client, memberId, signal)).toEqual({
      data: parsedCard,
      error: null,
    });
    expect(await listFaculties(client, signal)).toEqual({ data: parsedFaculties, error: null });
    expect(sent).toEqual([
      { url: 'get_person_card', body: { p_user_id: memberId } },
      { url: 'list_faculties', body: {} },
    ]);
  });

  it("reads the server's JSON 404 as not_found", async () => {
    expect(
      await getPersonCard(
        realClient(() => Promise.resolve(json(notFound, 404))),
        otherId,
        new AbortController().signal,
      ),
    ).toEqual({ data: null, error: { code: 'not_found', params: {}, hint: 'errors.not_found' } });
  });

  it('is timeout when the caller aborts the call, and it resolves rather than rejects', async () => {
    const controller = new AbortController();
    let started: () => void = () => undefined;
    const sentCall = new Promise<void>((resolve) => {
      started = resolve;
    });
    const hanging: Fetch = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          reject(new DOMException('This operation was aborted', 'AbortError'));
        });
        started();
      });
    const pending = listFaculties(realClient(hanging), controller.signal);
    await sentCall;
    controller.abort();
    expect(await pending).toEqual({
      data: null,
      error: { code: 'timeout', params: {}, hint: null, status: 0 },
    });
  });

  it('is network when the fetch fails before any answer', async () => {
    const offline: Fetch = () => Promise.reject(new TypeError('Network request failed'));
    expect(
      await getPersonCard(realClient(offline), memberId, new AbortController().signal),
    ).toEqual({
      data: null,
      error: { code: 'network', params: {}, hint: null, status: 0 },
    });
  });
});
