// An in-memory stand-in for B13a's svc functions, for the Deno tests (B13b): the same rules as the SQL
// (pgTAP proves those): a claim takes due rows atomically, sets them sending with one attempt more and gives
// each its tokens; a row with no token left is cancelled; a mark moves a row only while it is still sending
// under the result's attempt, once; a retryable failure is failed until the test lets the back-off pass
// (passBackOff), dead at 6 attempts; prune deletes a token by its string. Fictitious data only.
import type { ClaimedRow, DueReceipt, MarkResult, Svc } from '../svc.ts';

export const MAX_ATTEMPTS = 6;

export interface MemoryRow {
  id: number;
  status: 'pending' | 'sending' | 'sent' | 'failed' | 'dead' | 'cancelled';
  attempts: number;
  due: boolean;
  recipient: string;
  notification_id: string;
  type: string;
  generic_key: string;
  priority: string;
  deep_link: string | null;
  tickets: { id: string; token_id: string }[];
  last_error: string | null;
}

export class MemorySvc implements Svc {
  readonly rows: MemoryRow[] = [];
  readonly tokens = new Map<string, { id: string; token: string }[]>();
  readonly pruned: string[] = [];
  readonly calls: { claim: number; mark: number } = { claim: 0, mark: 0 };
  private nextRow = 1;
  private nextToken = 1;

  addRecipient(recipient: string, tokens: string[]): void {
    this.tokens.set(
      recipient,
      tokens.map((token) => ({
        id: `00000000-0000-4000-8000-${String(this.nextToken++).padStart(12, '0')}`,
        token,
      })),
    );
  }

  addRow(recipient: string, overrides: Partial<MemoryRow> = {}): MemoryRow {
    const id = this.nextRow++;
    const row: MemoryRow = {
      id,
      status: 'pending',
      attempts: 0,
      due: true,
      recipient,
      notification_id: `10000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
      type: 'request.created',
      generic_key: 'push.request',
      priority: 'high',
      deep_link: `cousj-dev://trip/20000000-0000-4000-8000-${String(id).padStart(12, '0')}`,
      tickets: [],
      last_error: null,
      ...overrides,
    };
    this.rows.push(row);
    return row;
  }

  /** The back-off passed: failed rows are due again. */
  passBackOff(): void {
    for (const row of this.rows) if (row.status === 'failed') row.due = true;
  }

  /** outbox-sweep's reset of a row stuck in sending (more than 5 minutes). */
  resetStuck(): void {
    for (const row of this.rows) {
      if (row.status === 'sending') {
        row.status = 'pending';
        row.due = true;
      }
    }
  }

  claim(batch: number): Promise<ClaimedRow[]> {
    this.calls.claim += 1;
    if (batch < 1 || batch > 100) return Promise.reject(new Error('invalid_input'));
    const due = this.rows.filter(
      (row) => (row.status === 'pending' || row.status === 'failed') && row.due,
    );
    for (const row of due) {
      if ((this.tokens.get(row.recipient) ?? []).length === 0) {
        row.status = 'cancelled';
        row.last_error = 'no_token';
      }
    }
    const claimed = due.filter((row) => row.status !== 'cancelled').slice(0, batch);
    for (const row of claimed) {
      row.status = 'sending';
      row.attempts += 1;
      row.due = false;
    }
    return Promise.resolve(
      claimed.map((row) => ({
        id: row.id,
        attempt: row.attempts,
        notification_id: row.notification_id,
        type: row.type,
        generic_key: row.generic_key,
        priority: row.priority,
        collapse_key: null,
        deep_link: row.deep_link,
        tokens: [...(this.tokens.get(row.recipient) ?? [])],
      })),
    );
  }

  mark(results: MarkResult[]): Promise<{ marked: number; skipped: number }> {
    this.calls.mark += 1;
    let marked = 0;
    let skipped = 0;
    for (const result of results) {
      const row = this.rows.find((candidate) => candidate.id === result.id);
      if (row?.status !== 'sending' || row.attempts !== result.attempt) {
        skipped += 1;
        continue;
      }
      if (result.ok) {
        row.status = 'sent';
        row.tickets = result.tickets ?? [];
        row.last_error = null;
      } else {
        row.status = result.retry === true && row.attempts < MAX_ATTEMPTS ? 'failed' : 'dead';
        row.last_error = result.error ?? null;
      }
      marked += 1;
    }
    return Promise.resolve({ marked, skipped });
  }

  prune(token: string): Promise<boolean> {
    this.pruned.push(token);
    let found = false;
    for (const [recipient, list] of this.tokens) {
      const kept = list.filter((entry) => entry.token !== token);
      if (kept.length !== list.length) found = true;
      this.tokens.set(recipient, kept);
    }
    return Promise.resolve(found);
  }

  /** Every sent row's tickets whose token still exists (the SQL adds the 15-35 minute window). */
  receiptsDue(): Promise<DueReceipt[]> {
    const tokenById = new Map(
      [...this.tokens.values()].flat().map((entry) => [entry.id, entry.token]),
    );
    return Promise.resolve(
      this.rows
        .filter((row) => row.status === 'sent')
        .flatMap((row) =>
          row.tickets.flatMap((ticket) => {
            const token = tokenById.get(ticket.token_id);
            return token === undefined ? [] : [{ ticket_id: ticket.id, token }];
          }),
        ),
    );
  }
}
