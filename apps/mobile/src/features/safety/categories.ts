// The report categories (05 M62; 02 §4 `report_category`; copy-notes §M62): the code the server stores, the
// key of the English label, and the order the sheet lists them in. "Didn't respect the charter" has no enum
// value of its own: it is filed as `discrimination`, the one charter breach 02 names (to confirm with the
// moderation design, noted in the B39 notes). `spam` and `low_rating_followup` are filed by the system or by
// another flow (M48), never picked here, but My reports still has to name them.
import { tk } from '@cousj/i18n';
import type { ReportCategory } from './types';

export const CATEGORY_LABEL = {
  unsafe_driving: tk('report.category.unsafeDriving'),
  harassment: tk('report.category.harassment'),
  inappropriate_message: tk('report.category.inappropriateMessages'),
  asked_for_cash_or_fare: tk('report.category.askedForCash'),
  discrimination: tk('report.category.charter'),
  fake_identity: tk('report.category.fakeProfile'),
  payment: tk('report.category.payment'),
  other: tk('report.category.other'),
  spam: tk('report.category.spam'),
  low_rating_followup: tk('report.category.lowRatingFollowup'),
} as const satisfies Record<ReportCategory, string>;

/** Step 1's rows, in the design's order; Payment problem (X6) is added before Other only when its flag is on. */
export const PICKABLE_CATEGORIES = [
  'unsafe_driving',
  'harassment',
  'inappropriate_message',
  'asked_for_cash_or_fare',
  'discrimination',
  'fake_identity',
  'other',
] as const satisfies readonly ReportCategory[];

export const PAYMENT_CATEGORY = 'payment' satisfies ReportCategory;
