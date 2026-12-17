// The tab counts' shared store (05 §3.3, B25): the Requests and Chats screens publish what they read, the
// tab bar reads it. Nothing known reads as 0 (no badge), and a sign-out forgets both.
import {
  beginTabRead,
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
    publishTabCount('requests', 2, beginTabRead());
    publishTabCount('chats', 5, beginTabRead());
    expect(getTabCounts()).toEqual({ trips: 0, requests: 2, chats: 5 });
  });

  it('never reads below 0', () => {
    publishTabCount('chats', -3, beginTabRead());
    expect(getTabCounts().chats).toBe(0);
  });

  it('tells a subscriber when a count changes, and not when it does not', () => {
    const listener = jest.fn();
    const stop = subscribeTabCounts(listener);
    publishTabCount('requests', 1, beginTabRead());
    publishTabCount('requests', 1, beginTabRead());
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
    publishTabCount('requests', 4, beginTabRead());
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('forgets both counts on reset', () => {
    publishTabCount('requests', 2, beginTabRead());
    publishTabCount('chats', 1, beginTabRead());
    resetTabCounts();
    expect(getTabCounts()).toEqual({ trips: 0, requests: 0, chats: 0 });
  });

  it('drops an answer from a read that began before a newer one that has already applied', () => {
    const older = beginTabRead();
    const newer = beginTabRead();
    publishTabCount('requests', 1, newer);
    publishTabCount('requests', 2, older);
    expect(getTabCounts().requests).toBe(1);
  });

  it('orders reads per tab: a newer chats answer does not shadow an older requests one', () => {
    const requests = beginTabRead();
    const chats = beginTabRead();
    publishTabCount('chats', 3, chats);
    publishTabCount('requests', 2, requests);
    expect(getTabCounts()).toEqual({ trips: 0, requests: 2, chats: 3 });
  });

  it('drops an answer from a read that began before a reset (the member went out)', () => {
    const before = beginTabRead();
    resetTabCounts();
    publishTabCount('chats', 6, before);
    expect(getTabCounts().chats).toBe(0);
    publishTabCount('chats', 1, beginTabRead());
    expect(getTabCounts().chats).toBe(1);
  });
});
