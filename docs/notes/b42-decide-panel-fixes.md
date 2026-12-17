# b42-decide-panel-fixes

B42 part 4c: three lows from the reviews of the Decide panel (#434). No migration.

## CHANGELOG

### Fixed

- B42 (part 4c): after the server refuses a decision because the contest changed (`invalid_state` or `invalid_input`)
  the contest is read again, so a retry no longer repeats the refusal from stale marks; a failed re-read keeps the
  open dialog and its text; the reference shown with an unknown error is the start of the request id the console
  sent, as design 06's error message names it.

## AI-USAGE

| Date            | Step | What was done                                                                                     |
| --------------- | ---- | ------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B42  | Cloud thread (Claude Sonnet): the three lows of the Decide panel, tests first; post-merge review. |
