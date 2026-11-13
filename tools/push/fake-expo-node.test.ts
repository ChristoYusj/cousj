// The Node adapter of the fake Expo Push server (B13b): real sockets on 127.0.0.1, Expo's shapes through
// ExpoPushProvider, and a lost response seen by the client as a network failure.
import { describe, expect, it } from 'vitest';
import { createFakeExpoServer, ExpoPushProvider, PushSendError } from '@cousj/push';
import { serveFake } from './fake-expo-node.ts';

const message = {
  to: 'ExponentPushToken[b13b-node]',
  body: 'You have a new ride request',
  data: { type: 'request.created', id: 'node' },
  priority: 'high' as const,
};

describe('serveFake (the end-to-end suite’s fake Expo Push server)', () => {
  it('serves sends and receipts, and breaks the socket on a lost response', async () => {
    let lose = false;
    const fake = createFakeExpoServer({ decide: () => (lose ? { kind: 'lost' } : { kind: 'ok' }) });
    const served = await serveFake(fake.handle, '127.0.0.1');
    try {
      const expo = new ExpoPushProvider({
        url: `http://127.0.0.1:${String(served.port)}/--/api/v2`,
      });
      const [ticket] = await expo.send([message]);
      expect(ticket?.status).toBe('ok');
      const id = ticket?.status === 'ok' ? ticket.id : '';
      expect(await expo.receipts([id])).toEqual({ [id]: { status: 'ok' } });
      lose = true;
      const error: unknown = await expo.send([message]).catch((thrown: unknown) => thrown);
      expect(error).toBeInstanceOf(PushSendError);
      expect((error as PushSendError).code).toBe('network');
      expect(fake.deliveries).toHaveLength(2); // delivered, then the answer was lost
      const get = await fetch(`http://127.0.0.1:${String(served.port)}/--/api/v2/push/send`);
      expect(get.status).toBe(405);
    } finally {
      await served.close();
    }
  });
});
