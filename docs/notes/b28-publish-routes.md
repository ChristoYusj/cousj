# b28-publish-routes

B28 part 3d (the publish routes) and part 3c (the publish logic), moved from the logs by `pnpm docs:adopt`.

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Recorded in full |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------- |
| Tue 15 Dec 2026 | B28 | Decided by Claude (technical; B28 parts 3c and 3d, the publish routes). (1) The route components have their own entry, `features/publish/routes.ts`, which only the route files import: the index stays light for the find screens. (2) `useActiveCampuses` lives in a `campuses` feature (05 §2's tree), shared by M16 and M22. (3) Until B15's `quotePublish` lands, the quote port answers `unknown`, so Publish fails closed; part 3e swaps the call in. (4) A refusal shows as a snackbar with its sentence; moving each field error back to M16 (05 M20 States) comes later. (5) M21 replaces the whole publish stack. (6) The stack is a card stack for now: its modal presentation needs the root layout, edited last. | B28 part 3 PRs   |

## AI-USAGE

| Date            | Step | What was done                                                               |
| --------------- | ---- | --------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B28  | Cloud lane L2: the publish logic and routes (parts 3c and 3d), tests first. |

## CHANGELOG

### Added

- B28 (part 3c, the publish logic): M17's point comes back through `lib/pin-result.ts` (to 5 decimals); the
  publish quote is asked after 500 ms of quiet and belongs to its request only; Publish keeps one key across
  the consent, a new quote and a retry, opens M38 on `live_consent_required` and M08 on
  `driver_attestation_required`; `useActiveCampuses` in a new `campuses` feature, shared with M22.
- B28 (part 3d, the publish routes): `(app)/publish` (M16, M19, M20, M21) on one draft in memory, wired to
  `publish_trip` and `record_consent`; M21 replaces the stack, so back never reaches a second Publish; Done
  opens the trip and Add the return trip starts M16 from the campus. The quote waits for B15's client.
