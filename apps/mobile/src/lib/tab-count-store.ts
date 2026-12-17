// The tab bar's counts, shared (05 §3.3, S0-62; B25). The Requests and Chats screens publish what they have
// just read (the cards in To answer, the threads with something unread), and the shell reads the same numbers
// for the tab bar, so one read serves the tab and its badge and the badge moves the moment its tab does. A count
// nobody has published reads 0, so no badge shows; a number is never guessed. Trips has no read yet (05 §3.3's
// "occurrences that need a decision" has no RPC), so it stays 0.
import { useSyncExternalStore } from 'react';

export type PublishedTab = 'requests' | 'chats';
export interface StoredTabCounts {
  trips: number;
  requests: number;
  chats: number;
}

const ZERO: StoredTabCounts = { trips: 0, requests: 0, chats: 0 };
let counts: StoredTabCounts = ZERO;
// Every read takes a ticket when it starts; an answer applies only if no newer read of its tab has applied and
// no reset came after it, so a slow older answer never overwrites a newer one, and a read begun by a member
// who has since gone out cannot show their count to the next (reset raises the floor).
let nextTicket = 0;
let floor = 0;
const applied: Record<PublishedTab, number> = { requests: 0, chats: 0 };
const listeners = new Set<() => void>();

function set(next: StoredTabCounts): void {
  counts = next;
  for (const listener of [...listeners]) listener();
}

export function getTabCounts(): StoredTabCounts {
  return counts;
}

/** Call when a read starts; pass the ticket to publishTabCount with its answer. */
export function beginTabRead(): number {
  nextTicket += 1;
  return nextTicket;
}

/**
 * A read's count for its tab; a negative number reads as 0, and the same number is no change. An answer whose
 * read began before a newer applied one, or before the last reset, is dropped.
 */
export function publishTabCount(tab: PublishedTab, count: number, ticket: number): void {
  if (ticket <= floor || ticket < applied[tab]) return;
  applied[tab] = ticket;
  const value = Math.max(0, count);
  if (counts[tab] !== value) set({ ...counts, [tab]: value });
}

/** Forgets every count (the member went out), and every read still running. */
export function resetTabCounts(): void {
  floor = beginTabRead();
  applied.requests = 0;
  applied.chats = 0;
  if (counts !== ZERO) set(ZERO);
}

export function subscribeTabCounts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useStoredTabCounts(): StoredTabCounts {
  return useSyncExternalStore(subscribeTabCounts, getTabCounts, getTabCounts);
}
