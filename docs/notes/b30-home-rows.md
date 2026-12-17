# b30-home-rows

Home wired to get_home (B30, 05 M11; S0-62, S0-86, S0-87): the last of three parts of Home's next ride and attention
line.

## CHANGELOG

### Added

- B30: Home shows what get_home reads. On top of the Where to? field: the attention line when something waits
  (requests to answer, invites, changed trips, joined by " · ", one 48 dp button to Requests, Trips or a list sheet)
  and the next ride in an outlined box (a booked seat: the title line and its trip card, the driver row opening the
  person card; a trip driven: one button with "Leaves" and the passengers line). Home's bell, a white round 48 dp
  button at the top end, opens the inbox (M43) and shows its unread count in the red badge ("Notifications, 3
  unread"); the count is read again each time Home regains focus.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B30  | Cloud thread (Claude Sonnet): split Home's wiring out of the lane's B30 Home rows part, rebuilt on main with the bell's refetch on focus (new code, tested first). |
