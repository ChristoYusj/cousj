# b40-report-detail-page

B40, console: the report detail page (06 §9.3 Detail), read only; the Take, Release and Decide controls follow.

## CHANGELOG

### Added

- B40 (06 §9.3, console): the report page `/reports/:id`. It shows the report (status, source, age, the reported member, the
  reporter, the assignee, the reporter's text and, once closed, the reason), the evidence snapshot as filed (the trip with
  its stop labels, the captured messages as bubbles, the request note), the reported member's history with each sanction
  and the related reports. Member-written text is plain text. No coordinate is shown.

## AI-USAGE

| Date            | Step | What was done                                                                                            |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B40  | Cloud thread (Claude Sonnet): the console report detail page, read only, tests first (part 1 of the UI). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                         | Source                                                |
| --------------- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| Fri 18 Dec 2026 | B40 | Decided by Claude (technical, easy to undo). The report page is built read only first: no audit-trail block (no read for it yet), no "contests on the same trip" in Related, no "View full conversation", no photo, no Overdue or "money held" badge. The Take, Release and Decide controls are the next part and take the right-hand column of S0-136's layout. | `apps/console/src/pages/reports/ReportDetailPage.tsx` |
