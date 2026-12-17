// B38a client part 1 (04 §5.4): the driver's side of the live: topic. Positions go out as Realtime Broadcast on
// the private topic `live:<session>`, never through a table (04 §5.4: Broadcast from Database keeps rows).
import { describe, expect, it, vi } from 'vitest';
import { LIVE_POS_EVENT, openLiveChannel, type LiveChannelClient } from '../index.ts';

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
    await live.send({ v: 2 });
    expect(channel.send).toHaveBeenCalledWith({
      type: 'broadcast',
      event: LIVE_POS_EVENT,
      payload: { v: 2 },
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
    await expect(live.send({ v: 2 })).rejects.toThrow('live_send_failed');
  });

  it('close removes the channel once, and later sends fail', async () => {
    const { client, channel } = fake();
    const live = await openLiveChannel(client, TOPIC);
    await live.close();
    await live.close();
    expect(client.removeChannel).toHaveBeenCalledTimes(1);
    expect(client.removeChannel).toHaveBeenCalledWith(channel);
    await expect(live.send({ v: 2 })).rejects.toThrow('live_send_failed');
  });
});
