# b46-overview-page

B46 part 2: the console Overview page (C02) on top of `admin_overview`.

## CHANGELOG

### Added

- B46 (06 §9.2, console): the Overview page at `/`. A "Needs you" list with one row per non-zero queue item (overdue reports and contests first, in red text with a red disc, then reports, then contests), each linking to its list with the matching filter, and how old the oldest report in the queue is. Then "Campuses this week" as a table (trips in the next 7 days, booked seats, open passenger pins; a campus with 0 stays listed). A campus filter, the counts read again every 60 s while the tab is visible. Typed `adminOverview` call and `parseAdminOverview` parser.

## AI-USAGE

| Date            | Step | What was done                                                                                       |
| --------------- | ---- | --------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B46  | Cloud thread (Claude Sonnet): the Overview page, tests first (part 2, console). Opus critique next. |

## decisions-log

| Date | Id | Decision | Source |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B46 | Decided by Claude (technical, easy to undo; B46 part 2). The Overview always reads the all-campuses counts, because a filtered answer lists only its own campus and the campus filter needs the whole list; a campus read runs only while one is chosen. The oldest-report age is one line under the list (the server gives one `oldest_open_at` for the whole queue), not a per-row age. The sidebar badges wait for the sidebar itself (the shell has no items yet; B19 and later), and will read `reports.queue_total` from the all-campuses read. Overdue reports link to the open list (`status=open`), as overdue means open with no first action. | `apps/console/src/pages/overview/OverviewPage.tsx` |

## steps-status

```yaml
steps:
  B46:
    status: in-progress
```
