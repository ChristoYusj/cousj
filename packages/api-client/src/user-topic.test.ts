// The signed-in member's user: topic, shared (B25, B38a part 4; 02 §7.2; 05 §8): the app has several listeners on
// one private channel (the inbox's notification.created, the driver's live.restart), so subscribeNotifications and
// subscribeLiveRestart share one channel per client and topic, left only when the last listener leaves. The rejoin
// after a removal, a bad id and a client that throws are tested through subscribeLiveRestart (live-session.test.ts).
import { describe, expect, it, vi } from 'vitest';
import {
  subscribeLiveRestart,
  subscribeNotifications,
  type NotificationHandlers,
  type UserTopicChannel,
  type UserTopicClient,
} from '../index.ts';

const uid = '3c9d1e2f-5a6b-4c7d-8e9f-0a1b2c3d4e5f';
const otherUid = '9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d';
const notification = '6f1c2d3e-4b5a-4c6d-8e7f-9a0b1c2d3e4f';
const session = '0b5a3c1e-7d2f-4e8a-9c6b-1f2e3d4c5b6a';
const messageId = 'f6c6d68a-749b-492a-a10f-f4afcf86e844';

interface FakeChannel extends UserTopicChannel {
  topic: string;
  /** The events listened to, in the order added (a late listener may add one after the join). */
  events: string[];
  callbacks: Map<string, (message: { event: string; payload: unknown }) => void>;
  status?: (state: string, error?: Error) => void;
  subscribed: number;
}

/** The part of realtime-js the topic uses; as RealtimeClient does, it hands back the channel it still holds. */
function topicClient() {
  const held = new Map<string, FakeChannel>();
  const made: FakeChannel[] = [];
  const topics: { topic: string; options: unknown }[] = [];
  const waiting: (() => void)[] = [];
  const removeChannel = vi.fn(
    (channel: UserTopicChannel) =>
      new Promise<string>((resolve) => {
        waiting.push(() => {
          const fake = channel as FakeChannel;
          if (held.get(fake.topic) === fake) held.delete(fake.topic);
          resolve('ok');
        });
      }),
  );
  const client: UserTopicClient = {
    channel(topic, options) {
      topics.push({ topic, options });
      const existing = held.get(topic);
      if (existing !== undefined) return existing;
      const channel: FakeChannel = {
        topic,
        events: [],
        callbacks: new Map(),
        subscribed: 0,
        on(_type, filter, callback) {
          channel.events.push(filter.event);
          channel.callbacks.set(filter.event, callback);
          return channel;
        },
        subscribe(callback) {
          channel.subscribed += 1;
          if (channel.status === undefined && callback !== undefined) channel.status = callback;
          return channel;
        },
      };
      held.set(topic, channel);
      made.push(channel);
      return channel;
    },
    removeChannel,
  };
  const latest = () => made[made.length - 1];
  return {
    client,
    topics,
    made,
    removeChannel,
    send(message: { event: string; payload: unknown }) {
      latest()?.callbacks.get(message.event)?.(message);
    },
    status: (state: string) => latest()?.status?.(state),
    async finishRemovals() {
      await flush();
      for (const done of waiting.splice(0)) done();
      await flush();
    },
  };
}

async function flush() {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
}

const quiet = (): NotificationHandlers => ({ onCreated: vi.fn(), onJoined: vi.fn() });

describe('subscribeNotifications', () => {
  it("joins the member's own user:<id> as a private channel and listens to notification.created only", () => {
    const fake = topicClient();
    subscribeNotifications(fake.client, uid, quiet());
    expect(fake.topics).toEqual([{ topic: `user:${uid}`, options: { config: { private: true } } }]);
    expect(fake.made[0]?.events).toEqual(['notification.created']);
  });

  it('hands on a well-formed notification.created, and drops anything else', () => {
    const fake = topicClient();
    const onCreated = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onCreated });
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    fake.send({ event: 'notification.created', payload: { notification_id: 'x' } });
    fake.send({
      event: 'notification.created',
      payload: { notification_id: notification, body: 'hi' },
    });
    fake.send({ event: 'live.restart', payload: { notification_id: notification } });
    expect(onCreated.mock.calls).toEqual([[{ notificationId: notification }]]);
  });

  it('hears the event as Realtime delivers it, with the message id it adds', () => {
    const fake = topicClient();
    const onCreated = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onCreated });
    fake.send({
      event: 'notification.created',
      payload: { id: messageId, notification_id: notification },
    });
    expect(onCreated.mock.calls).toEqual([[{ notificationId: notification }]]);
  });

  it('tells when the topic is joined, the first time and after each loss, and only then', () => {
    const fake = topicClient();
    const onJoined = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onJoined });
    for (const state of ['SUBSCRIBED', 'CHANNEL_ERROR', 'TIMED_OUT', 'CLOSED', 'SUBSCRIBED']) {
      fake.status(state);
    }
    expect(onJoined).toHaveBeenCalledTimes(2);
  });

  it('tells nothing after the unsubscribe', () => {
    const fake = topicClient();
    const onJoined = vi.fn();
    const onCreated = vi.fn();
    subscribeNotifications(fake.client, uid, { onJoined, onCreated })?.unsubscribe();
    fake.status('SUBSCRIBED');
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(onJoined).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('a handler that throws does not stop the next event, nor the other listener', () => {
    const fake = topicClient();
    const onCreated = vi.fn(() => {
      throw new Error('boom');
    });
    const onRestart = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onCreated });
    subscribeLiveRestart(fake.client, uid, { onRestart, onJoined: vi.fn() });
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    fake.send({ event: 'live.restart', payload: { session_id: session } });
    expect(onCreated).toHaveBeenCalledTimes(2);
    expect(onRestart).toHaveBeenCalledTimes(1);
  });
});

describe('one channel for every listener of the user: topic', () => {
  it('joins the topic once for the inbox and the driver, and each hears only its own event', () => {
    const fake = topicClient();
    const onCreated = vi.fn();
    const onRestart = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onCreated });
    subscribeLiveRestart(fake.client, uid, { onRestart, onJoined: vi.fn() });
    expect(fake.topics).toHaveLength(1);
    expect(fake.made).toHaveLength(1);
    expect(fake.made[0]?.subscribed).toBe(1);
    expect(fake.made[0]?.events).toEqual(['notification.created', 'live.restart']);
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    fake.send({ event: 'live.restart', payload: { session_id: session } });
    expect(onCreated.mock.calls).toEqual([[{ notificationId: notification }]]);
    expect(onRestart.mock.calls).toEqual([[{ sessionId: session }]]);
  });

  it('two listeners of one event are both called, and a second of the same event adds no second binding', () => {
    const fake = topicClient();
    const first = vi.fn();
    const second = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onCreated: first });
    subscribeNotifications(fake.client, uid, { ...quiet(), onCreated: second });
    expect(fake.made[0]?.events).toEqual(['notification.created']);
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('a listener that comes after the join is told at once that the topic is joined', async () => {
    const fake = topicClient();
    const early = vi.fn();
    subscribeLiveRestart(fake.client, uid, { onRestart: vi.fn(), onJoined: early });
    fake.status('SUBSCRIBED');
    const late = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onJoined: late });
    await flush();
    expect(early).toHaveBeenCalledTimes(1);
    expect(late).toHaveBeenCalledTimes(1);
    fake.status('SUBSCRIBED');
    expect(early).toHaveBeenCalledTimes(2);
    expect(late).toHaveBeenCalledTimes(2);
  });

  it('a listener that comes while the topic is not joined is not told until it is', async () => {
    const fake = topicClient();
    subscribeLiveRestart(fake.client, uid, { onRestart: vi.fn(), onJoined: vi.fn() });
    fake.status('CHANNEL_ERROR');
    const late = vi.fn();
    subscribeNotifications(fake.client, uid, { ...quiet(), onJoined: late });
    await flush();
    expect(late).not.toHaveBeenCalled();
    fake.status('SUBSCRIBED');
    expect(late).toHaveBeenCalledTimes(1);
  });

  it('the first to leave does not remove the channel; the last does, once', async () => {
    const fake = topicClient();
    const onCreated = vi.fn();
    const onRestart = vi.fn();
    const inbox = subscribeNotifications(fake.client, uid, { ...quiet(), onCreated });
    const driver = subscribeLiveRestart(fake.client, uid, { onRestart, onJoined: vi.fn() });
    driver?.unsubscribe();
    driver?.unsubscribe();
    await fake.finishRemovals();
    expect(fake.removeChannel).not.toHaveBeenCalled();
    fake.send({ event: 'live.restart', payload: { session_id: session } });
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(onRestart).not.toHaveBeenCalled();
    expect(onCreated).toHaveBeenCalledTimes(1);
    inbox?.unsubscribe();
    inbox?.unsubscribe();
    await fake.finishRemovals();
    expect(fake.removeChannel).toHaveBeenCalledTimes(1);
    expect(fake.removeChannel).toHaveBeenCalledWith(fake.made[0]);
  });

  it('a listener that leaves before the old channel is gone joins nothing', async () => {
    const fake = topicClient();
    subscribeNotifications(fake.client, uid, quiet())?.unsubscribe();
    subscribeNotifications(fake.client, uid, quiet())?.unsubscribe();
    await fake.finishRemovals();
    await fake.finishRemovals();
    expect(fake.made).toHaveLength(1);
    expect(fake.removeChannel).toHaveBeenCalledTimes(1);
  });

  it("another member's topic is another channel, and another client shares nothing", () => {
    const fake = topicClient();
    subscribeNotifications(fake.client, uid, quiet());
    subscribeNotifications(fake.client, otherUid, quiet());
    expect(fake.topics.map((joined) => joined.topic)).toEqual([`user:${uid}`, `user:${otherUid}`]);
    const another = topicClient();
    subscribeNotifications(another.client, uid, quiet());
    expect(another.made).toHaveLength(1);
  });

  it('a listener that an earlier handler of the same event unsubscribed hears nothing more, nor is told of the join', () => {
    const fake = topicClient();
    const second = vi.fn();
    const secondJoined = vi.fn();
    let later: { unsubscribe(): void } | null = null;
    subscribeNotifications(fake.client, uid, {
      onCreated: () => later?.unsubscribe(),
      onJoined: () => later?.unsubscribe(),
    });
    later = subscribeNotifications(fake.client, uid, { onCreated: second, onJoined: secondJoined });
    fake.status('SUBSCRIBED');
    expect(secondJoined).not.toHaveBeenCalled();
    later = subscribeNotifications(fake.client, uid, { onCreated: second, onJoined: vi.fn() });
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(second).not.toHaveBeenCalled();
  });

  it('a topic whose channel could not be made is tried again by the next listener, for both', () => {
    const fake = topicClient();
    const real = fake.client.channel.bind(fake.client);
    let broken = true;
    const client: UserTopicClient = {
      channel(topic, options) {
        if (broken) throw new Error('no socket');
        return real(topic, options);
      },
      removeChannel: fake.client.removeChannel.bind(fake.client),
    };
    const first = vi.fn();
    const firstJoined = vi.fn();
    subscribeNotifications(client, uid, { onCreated: first, onJoined: firstJoined });
    expect(fake.made).toHaveLength(0);
    broken = false;
    const onRestart = vi.fn();
    subscribeLiveRestart(client, uid, { onRestart, onJoined: vi.fn() });
    expect(fake.made).toHaveLength(1);
    expect(fake.made[0]?.events).toEqual(['notification.created', 'live.restart']);
    fake.status('SUBSCRIBED');
    expect(firstJoined).toHaveBeenCalledTimes(1);
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('a retry after subscribe threw gets the same channel back and binds each event once', () => {
    const fake = topicClient();
    let failures = 1;
    const client: UserTopicClient = {
      channel(topic, options) {
        const channel = fake.client.channel(topic, options);
        const subscribe = channel.subscribe.bind(channel);
        channel.subscribe = (callback) => {
          if (failures > 0) {
            failures -= 1;
            throw new Error('WebSocket not available');
          }
          return subscribe(callback);
        };
        return channel;
      },
      removeChannel: fake.client.removeChannel.bind(fake.client),
    };
    const first = vi.fn();
    subscribeNotifications(client, uid, { onCreated: first, onJoined: vi.fn() });
    subscribeLiveRestart(client, uid, { onRestart: vi.fn(), onJoined: vi.fn() });
    expect(fake.made).toHaveLength(1);
    expect(fake.made[0]?.events).toEqual(['notification.created', 'live.restart']);
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(first).toHaveBeenCalledTimes(1);
  });

  it('a channel a failed join left held is heard through by the next topic of the same client', () => {
    const fake = topicClient();
    let failures = 1;
    const client: UserTopicClient = {
      channel(topic, options) {
        const channel = fake.client.channel(topic, options);
        const subscribe = channel.subscribe.bind(channel);
        channel.subscribe = (callback) => {
          if (failures > 0) {
            failures -= 1;
            throw new Error('WebSocket not available');
          }
          return subscribe(callback);
        };
        return channel;
      },
      removeChannel: fake.client.removeChannel.bind(fake.client),
    };
    subscribeNotifications(client, uid, quiet())?.unsubscribe();
    const onCreated = vi.fn();
    subscribeNotifications(client, uid, { ...quiet(), onCreated });
    fake.send({ event: 'notification.created', payload: { notification_id: notification } });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });
});
