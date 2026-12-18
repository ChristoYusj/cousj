# b38a-three-lows

Three small wording fixes on the live-session rules (B38a), plus the same rule in design 04 §5.5: design 08 says "confirmed or boarded", the inventory names staff dispute metadata, and the rls-matrix comment carries the block clause.

## CHANGELOG

### Changed

- B38a: design 08 §6.3, §6.8, §8.2 and §20 now say "confirmed or boarded passengers" for live sessions and the live topic, as 02 §6.10.1 and the policy do; the `live_sessions` rows of `docs/data-inventory.yaml` list staff as readers of dispute metadata only, through `admin_get_dispute`; the `security/rls-matrix.yaml` comment on `public.live_sessions` names the block clause; design 08 §6.3 and §20.4 name the staff line too, and design 04 §5.5 states the live topic's block rule and confirmed or boarded wording. No policy, test or migration changes.

## AI-USAGE

| Date            | Step | What was done                                                                                                         |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B38a | Cloud thread (Claude Sonnet): three wording lows on live sessions in design 08, the inventory and the matrix comment. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                        | Recorded in full      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- |
| Fri 18 Dec 2026 | B38a | Decided by Claude (wording only, easy to undo): the three files now say what 02 §6.10.1 and `rls_can_read_live` already say. The staff line follows 02 §6.10.1; `admin_get_dispute` does not return sessions yet (B42 owes it). | 08 §6.3, §20, 04 §5.5 |
