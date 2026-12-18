# b41-staff-page

B41: the console's Staff page, read side (06 §9.6, C06).

Notes as built: `admin_list_staff` has a typed read (`adminListStaff` in `@cousj/api-client`, `parseAdminStaff` in `@cousj/schemas`; keys as the server names them, role and account state stay text so an unknown value reads as a generic label) and `/staff` lists every member who holds a staff role: name, account state (the sanctions page's labels), each role with who granted it and when ("No granting member on record" when `granted_by` is null, which is the deployment bootstrap or a removed granter), last console sign-in ("Never" when null) and MFA enrolled yes or no. The page has no guard of its own (B19's AuthProvider is #360); the server refuses a non-admin with `forbidden` and the page then shows that sentence and no table. Still owed, each its own part: grant and revoke (the search of 06 §9.5 plus `ReasonDialog` with the typed `GRANT`), the sidebar link (the sidebar has no items yet), the Users pages (C05: `admin_search_users`, `admin_get_user`), and B45's cap on `wallet.step_up_max_age`.

## CHANGELOG

### Added

- B41: the console's Staff page lists every staff member with their roles, who granted them, last sign-in and MFA state.

## AI-USAGE

| Date            | Step | What was done                                                                                |
| --------------- | ---- | -------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B41  | Cloud thread (Claude Sonnet): the typed admin_list_staff read and the read-only /staff page. |

## steps-status

```yaml
steps:
  B41:
    status: in-progress
    notes: 'part 2 (database): admin_list_staff, role grant and revoke with the step-up setting, staff.admin_granted; part 3: the typed read and the read-only Staff page; open: grant and revoke on the page, the Users pages (C05), the sidebar link'
```
