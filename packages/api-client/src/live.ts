// B38a client part 1 (04 §5.4, §5.5): the driver's end of the private topic `live:<session uuid>`. A position goes
// out as one Realtime Broadcast message and is never stored (PV-1); the table-backed "Broadcast from Database" is
// never used for it, because those rows are kept. The RLS on `realtime.messages` (02 §7.2) decides who may send.
import { parseLivePos, type LivePos } from '@cousj/schemas';

/** The event name of a driver position message. */
export const LIVE_POS_EVENT = 'pos';

const LIVE_TOPIC = /^live:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The part of a realtime-js channel openLiveChannel uses. */
export interface LiveRealtimeChannel {
  subscribe(callback: (status: string, error?: Error) => void): unknown;
  send(message: { type: 'broadcast'; event: string; payload: unknown }): Promise<string>;
}

/** The part of a client openLiveChannel uses; a SupabaseClient has it. */
export interface LiveChannelClient {
  channel(topic: string, options: { config: { private: true } }): LiveRealtimeChannel;
  removeChannel(channel: LiveRealtimeChannel): Promise<unknown>;
}

export interface LiveChannel {
  /**
   * Sends one `pos` message. It is parsed with @cousj/schemas first and the parsed copy is what goes out
   * (L4: the server cannot check a Broadcast body): a payload that is not exactly a `LivePos` is not sent and
   * rejects with `live_payload_invalid`. Rejects with `live_send_failed` when the server did not take it.
   */
  send(payload: LivePos): Promise<void>;
  /** Leaves the topic; later sends fail. Safe to call twice. */
  close(): Promise<void>;
}

/**
 * Joins `live:<uuid>` as a private channel and resolves once the server let the caller in. Rejects with
 * `live_topic_invalid` before joining anything for another topic, and with `live_join_failed` (after leaving the
 * channel) when the join errors, times out or closes. The errors carry no coordinate, session or topic.
 */
export async function openLiveChannel(
  client: LiveChannelClient,
  topic: string,
): Promise<LiveChannel> {
  if (!LIVE_TOPIC.test(topic)) throw new Error('live_topic_invalid');
  const channel = client.channel(topic, { config: { private: true } });
  try {
    await new Promise<void>((resolve, reject) => {
      channel.subscribe((status) => {
        if (status === 'SUBSCRIBED') resolve();
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          reject(new Error('live_join_failed'));
        }
      });
    });
  } catch (error) {
    await Promise.resolve(client.removeChannel(channel)).catch(() => undefined);
    throw error;
  }
  let open = true;
  return {
    async send(payload) {
      const parsed = parseLivePos(payload);
      if (parsed === null) throw new Error('live_payload_invalid');
      let result: string | undefined;
      try {
        if (open)
          result = await channel.send({
            type: 'broadcast',
            event: LIVE_POS_EVENT,
            payload: parsed,
          });
      } catch {
        result = undefined;
      }
      if (result !== 'ok') throw new Error('live_send_failed');
    },
    async close() {
      if (!open) return;
      open = false;
      await Promise.resolve(client.removeChannel(channel)).catch(() => undefined);
    },
  };
}
