# b18b-data-table

The console's last shared components of 06 §8.2 and Q44's amber tokens (B18b part 4).

## CHANGELOG

### Added

- B18b part 4: the console's `DataTable` (keyset pages of 25 or 50) and `CampusFilter`, and the `--success` and
  `--warning` token variables.

## AI-USAGE

| Date            | Step | What was done                                                                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B18b | Console lane: B18b part 4, the tests first, then `DataTable`, `CampusFilter` and the console's success and warning token variables. |
| Thu 17 Dec 2026 | B18b | Cloud thread (Claude Opus): rebuilt B18b part 4 on main by cherry-pick, the log rows moved into this note.                          |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Recorded in full |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Tue 15 Dec 2026 | B18b | Decided by Claude (technical; B18b part 4). `DataTable` keeps one server page at a time by keyset (a stack of the cursors seen, so Previous asks nothing new), shows rows in the server's order with plain headers (no client sort, 06 §8.2) and is a plain table, without TanStack Table (approved, not needed for this). `CampusFilter` and the page-size control are native selects (no runtime style, 06 AC-6). Q44: the console gets `--success` and `--warning` from `ext.success` and `ext.warning` (text and borders on white, both measured pairs; no foreground variable until a fill needs one); `StatusBadge` uses them in place of `--chart-2` and `--chart-4`. | 07 §10           |

## steps-status

```yaml
steps:
  B18b:
    notes: 'part 1: the shared StatusBadge, UserChip and DateTime; part 2: shadcn/ui, ReasonDialog, DetailSheet, Toaster, MoneyText and get_public_config() at start-up; part 4: DataTable, CampusFilter and the --success and --warning tokens (Q44); open, local only: Playwright, axe, the Caddy CSP (part 3); needs nothing from B16 or B17'
```
