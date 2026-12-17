// B38a client part 1 (04 §5.4): the driver's side of the live: topic. Positions go out as Realtime Broadcast on
// the private topic `live:<session>`, never through a table (04 §5.4: Broadcast from Database keeps rows).
import type { LivePos } from '@cousj/schemas';
import { describe, expect, it, vi } from 'vitest';
import { LIVE_POS_EVENT, openLiveChannel, type LiveChannelClient } from '../index.ts';

const POS: LivePos = {
  v: 2,
  seq: 1,
  ts: 1_800_000_000_000,
  status: 'moving',
  lat: 33.9012,
  lng: 35.5199,
  acc: 20,
  hdg: 90,
  eta: { stops: [{ seq: 1, s: 300 }], src: 'model' },
};

const SESSION = 'a3a00000-0000-4000-8000-000000000001';
const TOPIC = `live:${SESSION}`;

function fake(status: string | null = 'SUBSCRIBED', sendResult: string = 'ok') {
  const channel = {
    subscribe: vi.fn((callback: (status: string, error?: Error) => void) => {
      if (status !== null) callback(status);
      return channel;
    }),
    send: vi.fn(() => Promise.resolve(sendResult)),
  };
  const client = {
    channel: vi.fn(() => channel),
    removeChannel: vi.fn(() => Promise.resolve('ok')),
  } satisfies LiveChannelClient;
  return { client, channel };
}

describe('openLiveChannel', () => {
  it('joins the private topic and sends each position as a `pos` broadcast', async () => {
    const { client, channel } = fake();
    const live = await openLiveChannel(client, TOPIC);
    expect(client.channel).toHaveBeenCalledWith(TOPIC, { config: { private: true } });
    await live.send(POS);
    expect(channel.send).toHaveBeenCalledWith({
      type: 'broadcast',
      event: LIVE_POS_EVENT,
      payload: POS,
    });
    expect(LIVE_POS_EVENT).toBe('pos');
  });

  it('joins nothing for a topic that is not live:<uuid>', async () => {
    const { client } = fake();
    for (const topic of [
      'live:nope',
      `conversation:${SESSION}`,
      `live:${SESSION}x`,
      `xlive:${SESSION}`,
      `realtime:live:${SESSION}`,
      '',
    ]) {
      await expect(openLiveChannel(client, topic)).rejects.toThrow('live_topic_invalid');
    }
    expect(client.channel).not.toHaveBeenCalled();
  });

  it.each(['CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED'])(
    'rejects, and leaves the channel, when the join ends in %s',
    async (status) => {
      const { client, channel } = fake(status);
      await expect(openLiveChannel(client, TOPIC)).rejects.toThrow('live_join_failed');
      expect(client.removeChannel).toHaveBeenCalledWith(channel);
    },
  );

  it('rejects a send the server did not accept', async () => {
    const { client } = fake('SUBSCRIBED', 'error');
    const live = await openLiveChannel(client, TOPIC);
    await expect(live.send(POS)).rejects.toThrow('live_send_failed');
  });

  it('close removes the channel once, and later sends fail', async () => {
    const { client, channel } = fake();
    const live = await openLiveChannel(client, TOPIC);
    await live.close();
    await live.close();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
    await expect(live.send(POS)).rejects.toThrow('live_send_failed');
  });

  it("sends a copy built from the parsed message, not the caller's object", async () => {
    const { client, channel } = fake();
    const live = await openLiveChannel(client, TOPIC);
    await live.send(POS);
    const sent = (channel.send.mock.calls[0] as unknown as [{ payload: unknown }])[0].payload;
    expect(sent).toEqual(POS);
    expect(sent).not.toBe(POS);
  });

  it.each([
    ['an extra key', { ...POS, text: 'hello passengers' }],
    ['an unrounded coordinate', { ...POS, lat: 33.901234 }],
    ['an unrounded accuracy', { ...POS, acc: 17 }],
    ['an unrounded heading', { ...POS, hdg: 91 }],
    ['a coordinate while starting', { ...POS, status: 'starting' }],
    ['a free text status', { ...POS, status: 'hi' }],
    ['nothing', undefined],
    ['a string', 'pos'],
  ])('sends nothing for a hand-built payload with %s', async (_name, payload) => {
    const { client, channel } = fake();
    const live = await openLiveChannel(client, TOPIC);
    await expect(live.send(payload as never)).rejects.toThrow('live_payload_invalid');
    expect(channel.send).not.toHaveBeenCalled();
  });

  it('keeps the channel open after a refused payload, and the error holds no coordinate', async () => {
    const { client, channel } = fake();
    const live = await openLiveChannel(client, TOPIC);
    const error = await live.send({ ...POS, lat: 33.901234 }).catch((e: unknown) => e);
    expect((error as Error).message).toBe('live_payload_invalid');
    expect(String(error)).not.toContain('33.9');
    expect(client.removeChannel).not.toHaveBeenCalled();
    await live.send(POS);
    expect(channel.send).toHaveBeenCalledTimes(1);
  });
});
