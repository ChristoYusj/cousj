// notify-dispatch's work (design 03 §3.20 steps 3-4, 01 §10.1; B13b): claim due outbox rows through
// svc.outbox_claim (at most 100), send one generic message per token to the PushProvider in requests of at
// most 100 messages and at most 6 at once, then record each row's outcome with svc.outbox_mark under the
// claim's attempt, and prune the tokens Expo calls DeviceNotRegistered. Repeats until a claim comes back
// empty or MAX_ROUNDS is reached (the one-minute sweep wakes it again). Nothing about a message (a token, a
// text) is logged or returned: only counts.
//
// A row's outcome (decisions log, B13b): sent when at least one of its tokens got an ok ticket (with those
// tickets), so a retry never pushes twice to a device that already has it; otherwise failed with a retry
// when any token's failure was retryable (network, 429, 5xx, MessageRateExceeded), else dead. A row whose
// generic key has no catalogue text is dead (`unknown_key`) and sends nothing.
import {
  DEAD_TOKEN,
  MAX_SEND,
  PushSendError,
  RETRYABLE_TICKET_ERRORS,
  errorCode,
  type PushMessage,
  type PushProvider,
} from '../../../packages/push/src/index.ts';
import { pushText } from '../_shared/push-text.ts';
import type { ClaimedRow, MarkResult, Svc } from '../_shared/svc.ts';

export const CLAIM_BATCH = 100;
/** 01 §10.1: at most 6 parallel connections to Expo. */
export const MAX_PARALLEL = 6;
export const MAX_ROUNDS = 10;

export interface DispatchSummary {
  claimed: number;
  sent: number;
  failed: number;
  dead: number;
  pruned: number;
  skipped: number;
}

type Outcome = { ok: true; ticket: string } | { ok: false; error: string; retry: boolean };

interface Outgoing {
  row: ClaimedRow;
  tokenId: string;
  message: PushMessage;
}

function messageFor(row: ClaimedRow, token: string, body: string): PushMessage {
  const data: Record<string, string> = { type: row.type, id: row.notification_id };
  if (row.deep_link !== null) data['url'] = row.deep_link;
  return { to: token, body, data, priority: row.priority === 'high' ? 'high' : 'normal' };
}

/** Runs `tasks` with at most `limit` running at once. */
async function inParallel(tasks: (() => Promise<void>)[], limit: number): Promise<void> {
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < tasks.length) {
      const task = tasks[next];
      next += 1;
      if (task !== undefined) await task();
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
}

async function sendAll(provider: PushProvider, outgoing: Outgoing[]): Promise<Outcome[]> {
  const outcomes: Outcome[] = new Array<Outcome>(outgoing.length);
  const tasks: (() => Promise<void>)[] = [];
  for (let start = 0; start < outgoing.length; start += MAX_SEND) {
    const chunk = outgoing.slice(start, start + MAX_SEND);
    tasks.push(async () => {
      try {
        const tickets = await provider.send(chunk.map((entry) => entry.message));
        tickets.forEach((ticket, index) => {
          if (ticket.status === 'ok') {
            outcomes[start + index] = { ok: true, ticket: ticket.id };
          } else {
            const code = errorCode(ticket);
            outcomes[start + index] = {
              ok: false,
              error: `ticket:${code}`,
              retry: RETRYABLE_TICKET_ERRORS.has(code),
            };
          }
        });
      } catch (error) {
        const failure =
          error instanceof PushSendError ? error : new PushSendError('provider_error', true);
        chunk.forEach((_entry, index) => {
          outcomes[start + index] = { ok: false, error: failure.code, retry: failure.retryable };
        });
      }
    });
  }
  await inParallel(tasks, MAX_PARALLEL);
  return outcomes;
}

function resultFor(row: ClaimedRow, outcomes: { tokenId: string; outcome: Outcome }[]): MarkResult {
  const tickets = outcomes.flatMap(({ tokenId, outcome }) =>
    outcome.ok ? [{ id: outcome.ticket, token_id: tokenId }] : [],
  );
  if (tickets.length > 0) return { id: row.id, attempt: row.attempt, ok: true, tickets };
  const failures = outcomes.flatMap(({ outcome }) => (outcome.ok ? [] : [outcome]));
  const retryable = failures.find((failure) => failure.retry);
  const first = retryable ?? failures[0];
  return {
    id: row.id,
    attempt: row.attempt,
    ok: false,
    retry: retryable !== undefined,
    error: first?.error ?? 'no_token',
  };
}

/** One claim, its sends and its marks. */
async function round(svc: Svc, provider: PushProvider, summary: DispatchSummary): Promise<number> {
  const rows = await svc.claim(CLAIM_BATCH);
  summary.claimed += rows.length;
  if (rows.length === 0) return 0;
  const outgoing: Outgoing[] = [];
  const results = new Map<number, MarkResult>();
  for (const row of rows) {
    const body = pushText(row.generic_key);
    if (body === undefined) {
      results.set(row.id, {
        id: row.id,
        attempt: row.attempt,
        ok: false,
        retry: false,
        error: 'unknown_key',
      });
      continue;
    }
    for (const token of row.tokens)
      outgoing.push({ row, tokenId: token.id, message: messageFor(row, token.token, body) });
  }
  const outcomes = await sendAll(provider, outgoing);
  const dead = new Set<string>();
  const byRow = new Map<number, { tokenId: string; outcome: Outcome }[]>();
  outgoing.forEach((entry, index) => {
    const outcome = outcomes[index] ?? { ok: false, error: 'provider_error', retry: true };
    if (!outcome.ok && outcome.error === `ticket:${DEAD_TOKEN}`) dead.add(entry.message.to);
    const list = byRow.get(entry.row.id) ?? [];
    list.push({ tokenId: entry.tokenId, outcome });
    byRow.set(entry.row.id, list);
  });
  for (const row of rows) {
    if (!results.has(row.id)) results.set(row.id, resultFor(row, byRow.get(row.id) ?? []));
  }
  const marks = [...results.values()];
  const { marked, skipped } = await svc.mark(marks);
  summary.skipped += skipped;
  for (const mark of marks) {
    if (mark.ok) summary.sent += 1;
    else if (mark.retry === true) summary.failed += 1;
    else summary.dead += 1;
  }
  for (const token of dead) {
    if (await svc.prune(token)) summary.pruned += 1;
  }
  return marked + skipped;
}

export async function dispatch(
  svc: Svc,
  provider: PushProvider,
  maxRounds = MAX_ROUNDS,
): Promise<DispatchSummary> {
  const summary: DispatchSummary = {
    claimed: 0,
    sent: 0,
    failed: 0,
    dead: 0,
    pruned: 0,
    skipped: 0,
  };
  for (let index = 0; index < maxRounds; index += 1) {
    if ((await round(svc, provider, summary)) === 0) break;
  }
  return summary;
}
