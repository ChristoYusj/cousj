// The quick replies of design 05 §13.4: the codes the server stores (02), the set each side of the ride
// sees, and the words the recipient's app writes for the sender's side. The order is the conversation
// board's (S10-Conversation: "I'm at the pickup", "5 min late", "On my way"), then the rest of 05's table.
import { tk } from '@cousj/i18n';

/** The side of the ride a member is on in this conversation (not a member role, which is never shown). */
export type RideSide = 'driver' | 'passenger';

const WORDS = {
  at_pickup: tk('chat.quickReply.at_pickup'),
  running_5_late: tk('chat.quickReply.running_5_late'),
  on_my_way: tk('chat.quickReply.on_my_way'),
  running_10_late: tk('chat.quickReply.running_10_late'),
  boarded: tk('chat.quickReply.boarded'),
  cant_find_you: tk('chat.quickReply.cant_find_you'),
} as const;

export type QuickReplyCode = keyof typeof WORDS;

const SETS: Record<RideSide, readonly QuickReplyCode[]> = {
  passenger: [
    'at_pickup',
    'running_5_late',
    'on_my_way',
    'running_10_late',
    'boarded',
    'cant_find_you',
  ],
  driver: ['at_pickup', 'running_5_late', 'on_my_way', 'running_10_late', 'cant_find_you'],
};

/** The replies a member on this side can send, in order. */
export function quickReplySet(side: RideSide): readonly QuickReplyCode[] {
  return SETS[side];
}

/** The i18n key of a reply's words, for the side that sent it. */
export function quickReplyKey(code: QuickReplyCode, sender: RideSide): string {
  return code === 'at_pickup' && sender === 'driver'
    ? tk('chat.quickReply.at_pickup.driver')
    : WORDS[code];
}

const OPENS_BEFORE_MS = 60 * 60_000;

/**
 * Whether the chips show (05 M42, S0-120 Q2): on trip day, from T−60 until arrival. The clock is the
 * caller's `now`; whether the ride has arrived is the trip's state, and the caller passes `arrived: true` for
 * a trip that is over by any other end (completed, cancelled, no-show), or the chips stay until read-only.
 */
export function quickRepliesOpen(trip: {
  departureAt: Date;
  arrived: boolean;
  now: Date;
}): boolean {
  return !trip.arrived && trip.now.getTime() >= trip.departureAt.getTime() - OPENS_BEFORE_MS;
}
