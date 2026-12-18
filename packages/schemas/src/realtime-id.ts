// The field Realtime adds to every broadcast it delivers from a database send (realtime.messages' own row id, a
// UUID): a payload the server's private.broadcast sent as {"trip_id": …} arrives as {"id": …, "trip_id": …}. A strict
// parser must let this one field through, or the handler never fires on a real device (proven against the local
// stack: tools/realtime/user-topic.int.test.ts). Optional, so a payload without it still parses. The value is never
// read: it is dropped by the parsers, which pick their fields one by one. Every other field stays refused.
import { z } from 'zod';

export const realtimeMessageId = z.uuid().optional();
