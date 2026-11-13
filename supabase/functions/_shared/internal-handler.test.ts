// The internal functions' HTTP shell (01 §4 rows 16 and 18; B13b): the signed header first, then the svc
// RPCs through PostgREST's svc profile and Expo's API at the configured URL only. The last case runs
// notify-dispatch over real sockets on 127.0.0.1 against the fake Expo Push server. Fictitious values only.
import assert from 'node:assert/strict';
import { createFakeExpoServer } from '../../../packages/push/src/index.ts';
import { dispatch } from '../notify-dispatch/dispatch.ts';
import { checkReceipts } from '../push-receipts/receipts.ts';
import { signInternal } from './internal-auth.ts';
import { internalHandler, type FunctionConfig } from './internal-handler.ts';
import { MemorySvc } from './testing/memory-svc.ts';

const SECRET = 'b13b-handler-test-secret-0123456789abcdef';
const SERVER_KEY = 'b13b-fictitious-server-key';
const PUSH_TOKEN = 'b13b-fictitious-expo-access-token';
const NOW = 1_800_000_000_000;
const DEVICE = 'ExponentPushToken[b13b-handler-device]';

function config(overrides: Partial<FunctionConfig> = {}): FunctionConfig {
  return {
    secret: SECRET,
    supabaseUrl: 'http://kong.test:8000',
    serverKey: SERVER_KEY,
    pushUrl: 'http://push.test/--/api/v2',
    pushToken: PUSH_TOKEN,
    ...overrides,
  };
}

/** PostgREST's svc RPCs over the in-memory svc: it refuses a call without the svc profile or the key. */
function postgrest(svc: MemorySvc, seen: string[]): (request: Request) => Promise<Response> {
  return async (request) => {
    const name = new URL(request.url).pathname.replace('/rest/v1/rpc/', '');
    seen.push(name);
    if (
      request.headers.get('content-profile') !== 'svc' ||
      request.headers.get('apikey') !== SERVER_KEY
    ) {
      return new Response('{}', { status: 401 });
    }
    const args = (await request.json()) as Record<string, unknown>;
    const result =
      name === 'outbox_claim'
        ? await svc.claim(args['p_batch'] as number)
        : name === 'outbox_mark'
          ? await svc.mark(args['p_results'] as never)
          : name === 'prune_push_token'
            ? await svc.prune(args['p_token'] as string)
            : await svc.receiptsDue();
    return new Response(JSON.stringify(result), { status: 200 });
  };
}

function setup(cfg = config()) {
  const svc = new MemorySvc();
  svc.addRecipient('maya', [DEVICE]);
  const expo = createFakeExpoServer({ accessToken: PUSH_TOKEN });
  const rpcs: string[] = [];
  const hosts: string[] = [];
  const rest = postgrest(svc, rpcs);
  const fetcher: typeof fetch = (input, init) => {
    const request = new Request(input, init);
    hosts.push(new URL(request.url).host);
    return new URL(request.url).host === 'kong.test:8000' ? rest(request) : expo.handle(request);
  };
  const lines: string[] = [];
  const opts = {
    config: cfg,
    now: () => NOW,
    fetch: fetcher,
    log: (line: string) => lines.push(line),
  };
  return {
    svc,
    expo,
    rpcs,
    hosts,
    lines,
    dispatcher: internalHandler(
      'notify-dispatch',
      (deps) => dispatch(deps.svc, deps.provider),
      opts,
    ),
    receipts: internalHandler(
      'push-receipts',
      (deps) => checkReceipts(deps.svc, deps.provider),
      opts,
    ),
  };
}

const post = async (name: string, header?: string): Promise<Request> =>
  new Request(`http://edge.test/${name}`, {
    method: 'POST',
    body: '{}',
    headers: {
      'x-internal-auth': header ?? (await signInternal(name, SECRET, Math.floor(NOW / 1000))),
    },
  });

Deno.test(
  'a signed wake claims, sends to the configured URL only and answers with counts',
  async () => {
    const { svc, expo, rpcs, hosts, lines, dispatcher } = setup();
    const row = svc.addRow('maya');
    const response = await dispatcher(await post('notify-dispatch'));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      claimed: 1,
      sent: 1,
      failed: 0,
      dead: 0,
      pruned: 0,
      skipped: 0,
    });
    assert.deepEqual(rpcs, ['outbox_claim', 'outbox_mark', 'outbox_claim']);
    assert.deepEqual([...new Set(hosts)].sort(), ['kong.test:8000', 'push.test']);
    assert.equal(expo.deliveries.length, 1);
    assert.equal(row.status, 'sent');
    // The log line holds counts only: no token, no text, no id.
    assert.deepEqual(lines, [
      '{"fn":"notify-dispatch","claimed":1,"sent":1,"failed":0,"dead":0,"pruned":0,"skipped":0}',
    ]);
    for (const secret of [
      DEVICE,
      'ride request',
      row.notification_id,
      SECRET,
      SERVER_KEY,
      PUSH_TOKEN,
    ]) {
      assert.ok(!lines.join('\n').includes(secret));
    }
  },
);

Deno.test(
  'refuses an unsigned, stale or misdirected wake before any call, with forbidden',
  async () => {
    const { svc, rpcs, hosts, dispatcher } = setup();
    svc.addRow('maya');
    const stale = await signInternal('notify-dispatch', SECRET, Math.floor(NOW / 1000) - 61);
    const other = await signInternal('push-receipts', SECRET, Math.floor(NOW / 1000));
    for (const request of [
      new Request('http://edge.test/notify-dispatch', { method: 'POST', body: '{}' }),
      await post('notify-dispatch', stale),
      await post('notify-dispatch', other),
      await post('notify-dispatch', SECRET),
    ]) {
      const response = await dispatcher(request);
      assert.equal(response.status, 403);
      assert.deepEqual(await response.json(), { code: 'forbidden' });
    }
    assert.deepEqual([rpcs, hosts], [[], []]);
  },
);

Deno.test(
  'a GET is invalid_input; a missing secret, URL or key is a bare 500 that calls nothing',
  async () => {
    const { dispatcher } = setup();
    const get = await dispatcher(new Request('http://edge.test/notify-dispatch'));
    assert.deepEqual([get.status, await get.json()], [405, { code: 'invalid_input' }]);
    for (const missing of [
      { secret: undefined },
      { secret: 'too-short' },
      { pushUrl: undefined },
      { serverKey: '' },
    ]) {
      const { dispatcher: handler, hosts } = setup(config(missing));
      const response = await handler(await post('notify-dispatch'));
      assert.deepEqual([response.status, await response.json(), hosts], [500, {}, []]);
    }
  },
);

Deno.test('a PostgREST failure is a bare 502 whose log names the status only', async () => {
  const { lines, dispatcher } = setup(config({ serverKey: 'b13b-wrong-server-key' }));
  const response = await dispatcher(await post('notify-dispatch'));
  assert.deepEqual([response.status, await response.json()], [502, {}]);
  assert.deepEqual(lines, ['{"fn":"notify-dispatch","error":"svc_401"}']);
});

Deno.test('push-receipts takes its own signed header and prunes a dead token', async () => {
  const { svc, expo, dispatcher, receipts } = setup();
  svc.addRow('maya');
  await dispatcher(await post('notify-dispatch'));
  expo.deadTokens.add(DEVICE);
  assert.equal(
    (
      await receipts(
        await post('push-receipts', await signInternal('notify-dispatch', SECRET, NOW / 1000)),
      )
    ).status,
    403,
  );
  const response = await receipts(await post('push-receipts'));
  assert.deepEqual(await response.json(), { checked: 1, errors: 1, pruned: 1 });
  assert.deepEqual(svc.pruned, [DEVICE]);
});

Deno.test(
  'over real sockets: ExpoPushProvider reaches the fake Expo Push server on 127.0.0.1',
  async () => {
    const svc = new MemorySvc();
    svc.addRecipient('maya', [DEVICE]);
    for (let index = 0; index < 3; index += 1) svc.addRow('maya');
    const expo = createFakeExpoServer({ accessToken: PUSH_TOKEN });
    const server = Deno.serve({ hostname: '127.0.0.1', port: 0, onListen: () => {} }, expo.handle);
    try {
      const rest = postgrest(svc, []);
      const handler = internalHandler(
        'notify-dispatch',
        (deps) => dispatch(deps.svc, deps.provider),
        {
          config: config({ pushUrl: `http://127.0.0.1:${String(server.addr.port)}/--/api/v2` }),
          now: () => NOW,
          // PostgREST stays in memory; the push requests go through the real fetch and socket.
          fetch: (input, init) => {
            const request = new Request(input, init);
            return new URL(request.url).host === 'kong.test:8000' ? rest(request) : fetch(request);
          },
          log: () => {},
        },
      );
      const response = await handler(await post('notify-dispatch'));
      assert.deepEqual(await response.json(), {
        claimed: 3,
        sent: 3,
        failed: 0,
        dead: 0,
        pruned: 0,
        skipped: 0,
      });
      assert.equal(expo.deliveries.length, 3);
    } finally {
      await server.shutdown();
    }
  },
);
