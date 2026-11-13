// push-receipts' work (03 §3.20 steps 4-5; BUILD-STEPS B13 Done-when (1): dead-token pruning), against the
// in-memory svc and FakePushProvider. Fictitious tokens only.
import assert from 'node:assert/strict';
import { FakePushProvider, PushSendError } from '../../../packages/push/src/index.ts';
import { MemorySvc } from '../_shared/testing/memory-svc.ts';
import { dispatch } from '../notify-dispatch/dispatch.ts';
import { checkReceipts } from './receipts.ts';

const token = (name: string): string => `ExponentPushToken[b13b-${name}]`;

Deno.test(
  'a DeviceNotRegistered receipt deletes its token once; ok and other errors keep theirs',
  async () => {
    const svc = new MemorySvc();
    const provider = new FakePushProvider();
    svc.addRecipient('maya', [token('maya-old'), token('maya-new')]);
    svc.addRecipient('karim', [token('karim')]);
    svc.addRow('maya');
    svc.addRow('maya');
    svc.addRow('karim');
    await dispatch(svc, provider);
    // After the send, Expo learns that maya-old was uninstalled, and karim's receipt has another error.
    provider.deadTokens.add(token('maya-old'));
    const karimTicket =
      provider.accepted.find(({ message }) => message.to === token('karim'))?.ticketId ?? '';
    provider.receiptErrors.set(karimTicket, 'MessageRateExceeded');
    const summary = await checkReceipts(svc, provider);
    assert.deepEqual(summary, { checked: 5, errors: 3, pruned: 1 });
    assert.deepEqual(svc.pruned, [token('maya-old')]);
    assert.deepEqual(
      [...svc.tokens.values()]
        .flat()
        .map((entry) => entry.token)
        .sort(),
      [token('karim'), token('maya-new')],
    );
    // A second run in the overlapping window (B13a round 1) prunes nothing more.
    assert.deepEqual(await checkReceipts(svc, provider), { checked: 3, errors: 1, pruned: 0 });
  },
);

Deno.test('asks for at most 1,000 receipts a request', async () => {
  const svc = new MemorySvc();
  const provider = new FakePushProvider();
  svc.addRecipient(
    'many',
    Array.from({ length: 11 }, (_, index) => token(`device-${String(index)}`)),
  );
  for (let index = 0; index < 100; index += 1) svc.addRow('many');
  await dispatch(svc, provider);
  const sizes: number[] = [];
  const receipts = provider.receipts.bind(provider);
  provider.receipts = (ids) => {
    sizes.push(ids.length);
    return receipts(ids);
  };
  const summary = await checkReceipts(svc, provider);
  assert.deepEqual(sizes, [1000, 100]);
  assert.equal(summary.checked, 1100);
});

Deno.test('a provider failure throws, so the next run reads the tickets again', async () => {
  const svc = new MemorySvc();
  const provider = new FakePushProvider();
  svc.addRecipient('lina', [token('lina')]);
  svc.addRow('lina');
  await dispatch(svc, provider);
  provider.failNext.push(new PushSendError('http_503', true));
  await assert.rejects(checkReceipts(svc, provider), PushSendError);
  assert.deepEqual(svc.pruned, []);
});

Deno.test('nothing due: no request at all', async () => {
  const svc = new MemorySvc();
  const provider = new FakePushProvider();
  let asked = 0;
  provider.receipts = () => {
    asked += 1;
    return Promise.resolve({});
  };
  assert.deepEqual(await checkReceipts(svc, provider), { checked: 0, errors: 0, pruned: 0 });
  assert.equal(asked, 0);
});

// Round 1, /code-review high (B13b).
Deno.test(
  'the dead tokens of a receipt chunk are pruned even when a later chunk fails',
  async () => {
    const svc = new MemorySvc();
    const provider = new FakePushProvider();
    svc.addRecipient(
      'many',
      Array.from({ length: 11 }, (_, index) => token(`device-${String(index)}`)),
    );
    for (let index = 0; index < 91; index += 1) svc.addRow('many'); // 1,001 tickets
    await dispatch(svc, provider);
    provider.deadTokens.add(token('device-0'));
    const receipts = provider.receipts.bind(provider);
    let calls = 0;
    provider.receipts = (ids) => {
      calls += 1;
      return calls === 2 ? Promise.reject(new PushSendError('http_503', true)) : receipts(ids);
    };
    await assert.rejects(checkReceipts(svc, provider), PushSendError);
    assert.equal(calls, 2);
    assert.deepEqual(svc.pruned, [token('device-0')]);
  },
);
