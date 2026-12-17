# b18b-carried-checks

B18b's three lines carried since 12 Nov 2026: the Lucide half of UI-6, the Semgrep rule of design 06 R-2, and the logical-class lint inside `cva()`. With them every part of B18b is on main.

Notes as built: the scan loads `security/semgrep/rules` and leaves `security/semgrep/tests` out; the rules' own fixtures run first, in the same gate, with `semgrep --test` and no network (`tools/ci/semgrep.ts`). A rule file with no fixture, a missed planted case or a reported clean case fails the gate. R-2's rule follows a table value across statements inside one function, and a destructured `insert`, `update`, `delete` or `upsert`; a table handed to another function is not followed, and the console holds no client of its own (the lint refuses `@supabase/supabase-js`). The logical-class lint reads strings in `cva`, `cn`, `clsx` and `twMerge` calls (the keys of a `cva` variant and its `defaultVariants` are not classes; a `clsx` key is), and in constants or properties named `…Class`, `…Classes`, `className` or `class`.

## CHANGELOG

### Added

- B18b: the console's carried checks. Design 06 R-2 has its Semgrep rule, `console-table-write`, with fixtures that run in the Semgrep gate; the logical-class lint reads class strings in `cva`, `cn`, `clsx`, `twMerge` and class constants; the Lucide names of the icon map are checked against `lucide-react` (`LUCIDE_UNCHECKED` is gone).

## AI-USAGE

| Date            | Step | What was done                                                                                                   |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18b | Cloud thread (Claude Sonnet): the Lucide check, the Semgrep R-2 rule and the logical-class lint inside `cva()`. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                                                                 | Source                                                                                    |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B18b | Decided by Claude (technical, easy to undo; B18b carried lines). Our own Semgrep rules live in `security/semgrep/rules`, their fixtures in `security/semgrep/tests` (the `semgrep/` folder of design 09's repository layout), and the labeler marks the folder security-critical. The gate runs `semgrep --test` on them before the scan. R-5 and R-6 stay ESLint rules. | 06 R-2, §3.1; 08 §15.3, §18.1; `evidence/steps/b18/scaffold.md` gaps 4 and 5; 12 Nov 2026 |

## steps-status

```yaml
steps:
  B18b:
    status: done
    notes: 'parts 1, 2, 3 and 4 and the carried checks (Lucide names, the R-2 Semgrep rule, class lint in cva) are on main; Playwright and axe run in the db job, all three browsers on the schedule'
```
