// Which screen a tap on a notification opens (design 05 §11). The names only for now: the table comes with
// the next commit.
import type { LinkResult } from './links';

export const NOTIFICATION_TYPES: readonly string[] = [];

export function notificationRoute(_type: unknown, _ids: unknown): LinkResult {
  return { kind: 'unknown' };
}
