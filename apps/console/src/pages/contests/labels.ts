// The words for a contest's subject, status and decision (design 06 §9.4). The values are the server's text, so
// one this build has no label for (a subject a later step adds, X6's payment before its wallet) reads as the
// group's generic label and never as the raw value.
import type { TFunction } from 'i18next';

export type ContestGroup =
  | 'subject'
  | 'status'
  | 'decision'
  | 'event'
  | 'source'
  | 'reason'
  | 'distBucket'
  | 'accBucket'
  | 'flag';

export function contestLabel(t: TFunction, group: ContestGroup, value: string): string {
  return t(`console.contests.${group}.${value}`, {
    defaultValue: t(`console.contests.${group}.unknown`),
  });
}
