# b45-settings-rpcs

B45 part 1: the settings registry's two console RPCs (06 §9.9, §9.10, §11), the cap on the step-up window, and nothing of the page yet.

Notes as built: `admin_list_settings(p_group)` returns the rows (06 §11's columns, never `updated_by`); a moderator reads the rules groups (the key prefixes of 06 §9.9: cancel, noshow, contest, request, invite, trip, match, chat, reliability, moderation, late, arrival, release, series), an admin every group. `admin_update_settings(p_changes, p_reason)` takes a list of 1 to 50 `{key, value, expected_version}`, one reason for the whole save, and applies it whole or not at all under the registry's settings lock: `not_found`, `setting_not_editable` (403, a new code with its `errors.` string), `version_conflict` (detail `{key, version}`), the key's `value_schema`, the console rules the schema cannot say (`support.contact_email` is an e-mail or empty, `app.environment_label` at most 60 characters, `app.min_version` is `{android, ios}` as x.y.z, the map URLs are https or empty), an unchanged value is refused (`no_change`), then the pairs (`late.grace_s` under `late.full_refund_after_s`, every top-up preset at most the maximum balance). Each key gets one new version and one `settings.update` audit row with `{key, old, new, version}`; a value the audit log refuses (an e-mail address) is logged as "withheld". An integer is saved as plain digits inside int4 (`11.0` is refused, since readers cast it with `::int`), and every integer key now has a maximum by unit (days 366, hours 8760, minutes 525600, seconds 604800, months 120, metres 100000, minor 100000000, no unit 1000000) so the readers' arithmetic cannot overflow. A save that touches an `auth.*` or `wallet.*` key needs a step-up SSO within `wallet.step_up_max_age` (08 §5.9). The word list holds at most 500 terms of 100 characters, the OSRM dataset version is a short token. An audit value the log mistakes for a coordinate (three decimals) is logged as text with a decimal comma. `wallet.step_up_max_age` now has a maximum of 60 minutes. The four object keys with only `{"type":"object"}` for a schema (`eta.tod_factors`, `notify.quiet_hours`, `trip.local_time_window`, `trip.pin_distance_km`) become read-only until their shape rules are written (06 §9.10), because a saved `{}` would switch off a reader's time-window guard. Not here, the next parts: `admin_settings_history`, the console page (C10 and C09, the diff dialog, the "applies to" lines), the production-only refusals (`auth.provider = keycloak`, `profile = demo`; `app.env` is not a registry key yet) and the shared bounds fixture file of 06 §11.

## CHANGELOG

### Added

- B45: the console's settings RPCs, `admin_list_settings` and `admin_update_settings` (versioned, audited, whole-or-nothing), and a 60-minute cap on the step-up window.

## AI-USAGE

| Date            | Step | What was done                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B45  | Cloud thread (Claude Sonnet): the settings list and save RPCs, their tests and matrix. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Recorded in full                                         |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Fri 18 Dec 2026 | B45 | Decided by Claude: a settings save needs the step-up SSO only when it touches an `auth.*` or `wallet.*` key (08 §5.9), and `wallet.step_up_max_age` is capped at 60 minutes so that a saved huge value cannot switch off the step-up of role changes; an unchanged value is refused; the audit row logs "withheld" for a value the audit log's personal-data check refuses; the four shapeless object keys are made read-only (`editable = false`) until their rules exist, a deferral of part of B45's page and rules work, not a cut. | supabase/migrations/20261221200000_b45_settings_rpcs.sql |

## steps-status

```yaml
steps:
  B45:
    status: in-progress
    notes: 'part 1, admin_list_settings and admin_update_settings with the step-up cap; open: admin_settings_history, the C09 and C10 pages, faculty and legal-document RPCs, the production-only refusals, the shared bounds fixtures'
```
