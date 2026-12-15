// The report categories (05 M62; 02 §4 `report_category`; copy-notes §M62): the code the server stores, the
// key of the English label, and the rows the sheet lists, in order. "Didn't respect the charter" has no enum
// value of its own, so its row is filed as `other`: a report is kept under legal hold and read by a
// moderator, so it must never record an allegation the member did not make (such as `discrimination`). The
// row keeps its own label on step 2. `discrimination`, `spam` and `low_rating_followup` are never picked
// here, but My reports still has to name them.
import { tk } from '@cousj/i18n';
import type { ReportCategory } from './types';

export const CATEGORY_LABEL = {
  unsafe_driving: tk('report.category.unsafeDriving'),
  harassment: tk('report.category.harassment'),
  inappropriate_message: tk('report.category.inappropriateMessages'),
  asked_for_cash_or_fare: tk('report.category.askedForCash'),
  discrimination: tk('report.category.discrimination'),
  fake_identity: tk('report.category.fakeProfile'),
  payment: tk('report.category.payment'),
  other: tk('report.category.other'),
  spam: tk('report.category.spam'),
  low_rating_followup: tk('report.category.lowRatingFollowup'),
} as const satisfies Record<ReportCategory, string>;

/** One row of step 1: what the member picks (`key`), what the server stores, and the row's label. */
export interface ReportCategoryRow {
  key: string;
  category: ReportCategory;
  label: string;
}

function row(category: ReportCategory): ReportCategoryRow {
  return { key: category, category, label: CATEGORY_LABEL[category] };
}

/** Step 1's rows, in the design's order; Payment problem (X6) is added before Other only when its flag is on. */
export const PICKABLE_ROWS: readonly ReportCategoryRow[] = [
  row('unsafe_driving'),
  row('harassment'),
  row('inappropriate_message'),
  row('asked_for_cash_or_fare'),
  { key: 'charter', category: 'other', label: tk('report.category.charter') },
  row('fake_identity'),
  row('other'),
];

export const PAYMENT_ROW: ReportCategoryRow = row('payment');
