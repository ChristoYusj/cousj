// The tab counts' shared store (05 §3.3, B25): the Requests and Chats screens publish what they read, the
// tab bar reads it. Nothing known reads as 0 (no badge), and a sign-out forgets both.
import {
  getTabCounts,
  publishTabCount,
  resetTabCounts,
  subscribeTabCounts,
} from './tab-count-store';

afterEach(() => {
  resetTabCounts();
});

describe('tab-count-store', () => {
  it('reads 0 for a count nobody has published', () => {
    expect(getTabCounts()).toEqual({ trips: 0, requests: 0, chats: 0 });
  });

  it('keeps what a screen published, per tab', () => {
    publishTabCount('requests', 2);
    publishTabCount('chats', 5);
    expect(getTabCounts()).toEqual({ trips: 0, requests: 2, chats: 5 });
  });

  it('never reads below 0', () => {
    publishTabCount('chats', -3);
    expect(getTabCounts().chats).toBe(0);
  });

  it('tells a subscriber when a count changes, and not when it does not', () => {
    const listener = jest.fn();
    const stop = subscribeTabCounts(listener);
    publishTabCount('requests', 1);
    publishTabCount('requests', 1);
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    publishTabCount('requests', 4);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('forgets both counts on reset', () => {
    publishTabCount('requests', 2);
    publishTabCount('chats', 1);
    resetTabCounts();
    expect(getTabCounts()).toEqual({ trips: 0, requests: 0, chats: 0 });
  });
});
