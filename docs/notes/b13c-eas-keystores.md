# b13c-eas-keystores

B13c: the runbook for the two Android keystores of the dev and staging apps (brief RE). Docs only. B13c stays `planned`: the first EAS build and the phone check are still to do.

## CHANGELOG

### Added

- B13c: runbook `docs/runbooks/eas-keystores.md` (one `eas credentials` run for `app.cousj.dev` and one for `app.cousj.staging`, with a pinned `eas-cli`).

## AI-USAGE

| Date            | Step | What was done                                                                                           |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B13c | Cloud thread (Claude Sonnet): the EAS keystores runbook, prompts read from the pinned `eas-cli` source. |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                           | Recorded in full               |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Thu 17 Dec 2026 | B13c | Decided by Claude: the keystores are run with `npx eas-cli@28.2.0` (not a repository dependency; 28.3.0 and later were under the 7-day release-age rule on 18 Dec), and no backup of the dev and staging keystores is kept (internal builds only). | docs/runbooks/eas-keystores.md |
