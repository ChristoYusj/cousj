// FakePushProvider (design 01 §10.1: "CI uses FakePushProvider"; B13b): an in-memory provider for unit
// tests. It accepts every message unless told otherwise, records what it accepted, and can fail whole sends,
// refuse a whole send that holds a given token, give error tickets (a dead token, a rate limit) and error
// receipts. It also records the most sends it had in flight at once, so a test can check the dispatcher's
// parallelism.
import {
  DEAD_TOKEN,
  MAX_RECEIPTS,
  MAX_SEND,
  PushSendError,
  type PushMessage,
  type PushProvider,
  type PushReceipt,
  type PushTicket,
} from './provider.ts';

export class FakePushProvider implements PushProvider {
  /** Every message accepted, in order, with its ticket id. */
  readonly accepted: { message: PushMessage; ticketId: string }[] = [];
  /** The size of each send call. */
  readonly sendSizes: number[] = [];
  /** Tokens Expo no longer knows: their tickets and receipts say DeviceNotRegistered. */
  readonly deadTokens = new Set<string>();
  /** Per token, an error ticket code to give (MessageRateExceeded, MessageTooBig…). */
  readonly ticketErrors = new Map<string, string>();
  /** Per ticket id, an error receipt code to give. */
  readonly receiptErrors = new Map<string, string>();
  /** A send holding one of these tokens is refused as a whole with its error (Expo's request-level 4xx). */
  readonly refuseWith = new Map<string, PushSendError>();
  /** The next sends fail as a whole with these errors, one each, in order. */
  readonly failNext: PushSendError[] = [];
  /** How long each send takes, so sends can overlap (ms). */
  delayMs = 0;
  maxInFlight = 0;
  private inFlight = 0;
  private nextId = 1;
  private readonly tokenOf = new Map<string, string>();

  async send(batch: readonly PushMessage[]): Promise<PushTicket[]> {
    if (batch.length > MAX_SEND) throw new PushSendError('batch_too_large', false);
    this.sendSizes.push(batch.length);
    this.inFlight += 1;
    this.maxInFlight = Math.max(this.maxInFlight, this.inFlight);
    try {
      if (this.delayMs > 0) await new Promise((resolve) => setTimeout(resolve, this.delayMs));
      const failure = this.failNext.shift();
      if (failure !== undefined) throw failure;
      for (const message of batch) {
        const refusal = this.refuseWith.get(message.to);
        if (refusal !== undefined) throw refusal;
      }
      return batch.map((message): PushTicket => {
        if (this.deadTokens.has(message.to)) {
          return { status: 'error', details: { error: DEAD_TOKEN } };
        }
        const error = this.ticketErrors.get(message.to);
        if (error !== undefined) return { status: 'error', details: { error } };
        const id = `fake-ticket-${String(this.nextId++)}`;
        this.accepted.push({ message, ticketId: id });
        this.tokenOf.set(id, message.to);
        return { status: 'ok', id };
      });
    } finally {
      this.inFlight -= 1;
    }
  }

  receipts(ids: readonly string[]): Promise<Record<string, PushReceipt>> {
    if (ids.length > MAX_RECEIPTS)
      return Promise.reject(new PushSendError('batch_too_large', false));
    const failure = this.failNext.shift();
    if (failure !== undefined) return Promise.reject(failure);
    const out: Record<string, PushReceipt> = {};
    for (const id of ids) {
      const token = this.tokenOf.get(id);
      const error =
        this.receiptErrors.get(id) ??
        (token !== undefined && this.deadTokens.has(token) ? DEAD_TOKEN : undefined);
      out[id] = error === undefined ? { status: 'ok' } : { status: 'error', details: { error } };
    }
    return Promise.resolve(out);
  }
}
