# b45-settings-history-rules

B45 part 2c: the settings registry's history read, the shape rules of the four object keys and the production-only refusals (06 §9.9, §9.10, §10, §11).

Notes as built: `admin_settings_history(p_key)` (admin, MFA, not audited) returns the 100 newest `settings.update` audit rows of the key as `{version, old, new, reason, at}`, newest first, never who saved; "withheld" stays withheld; the seed value has no row; `not_found` for an unknown key. `private.check_setting_rules` (now stable, it reads `app.env`) gains the shape rules: `eta.tod_factors` (`{windows, otherwise}`, at most 24 windows, days 1 to 7 without repeats, "HH:MM" with "24:00" allowed as an end, start before end, factors 1.00 to 3.00 with two decimals, no two windows sharing a day and an hour), `trip.local_time_window` (`{start, end}`, start before end, inside 05:00 to 22:59 because the series and pin CHECKs hard-wire it), `notify.quiet_hours` (`{start, end, low_priority_only: true}`, an end before the start wraps midnight, equal times refused, false refused until a reader honours it) and `trip.pin_distance_km` (`{min, max}`, 1 <= min < max <= 100, two decimals), and the four keys are editable again at the version they had. `auth.provider = keycloak`, `profile = demo` and an empty `support.contact_email` are refused when the database setting `app.env` is `production` (`invalid_input`, rule `non_production_only`; an unset `app.env` counts as not production). Not here, the next parts: the console history drawer (api-client call and parser, UI), the shared bounds fixture file `packages/schemas/fixtures/settings-bounds.json` run by Vitest and pgTAP (06 §11), `admin_upsert_faculty` and `admin_publish_legal_document`.

## CHANGELOG

### Added

- B45: `admin_settings_history`, the shape rules of the ETA time-of-day table, the trip time window, the quiet hours and the pin distance (all four editable again), and the production-only refusals of the sign-in provider, the demo profile and an empty support contact.

## AI-USAGE

| Date            | Step | What was done                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B45  | Cloud thread (Claude Sonnet): the settings history read, the four shape rules, the production refusals, their tests. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                               | Recorded in full                                                  |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Fri 18 Dec 2026 | B45 | Decided by Claude: the production-only refusals read the database setting `app.env` that `deploy.sh` already writes (01 §8), not a new registry key, and an unset one counts as not production; the history is read from the audit rows (100 newest, no actor), so no new table; the pin distance and local time window keep the design's bounds (1 to 100 km; inside 05:00 to 22:59). | supabase/migrations/20261221240000_b45_settings_history_rules.sql |
