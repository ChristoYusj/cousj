// The tab bar's counts (05 §3.3): Trips, Requests and Chats. Until the inbox and the lists exist (B25's
// later parts: get_unread_counts and the user: channel), every count is 0, so no badge shows.
import { NO_COUNTS, type TabCounts } from '../../ui';

export function useTabCounts(): TabCounts {
  return NO_COUNTS;
}
