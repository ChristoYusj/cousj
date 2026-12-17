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
const listeners = new Set<() => void>();

function set(next: StoredTabCounts): void {
  counts = next;
  for (const listener of [...listeners]) listener();
}

export function getTabCounts(): StoredTabCounts {
  return counts;
}

/** A screen's fresh count for its tab; a negative number reads as 0, and the same number is no change. */
export function publishTabCount(tab: PublishedTab, count: number): void {
  const value = Math.max(0, count);
  if (counts[tab] !== value) set({ ...counts, [tab]: value });
}

/** Forgets every count (the member went out). */
export function resetTabCounts(): void {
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
