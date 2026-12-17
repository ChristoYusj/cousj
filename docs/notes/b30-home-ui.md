# b30-home-ui

The shared UI under Home's next ride and attention line (B30, 05 M11; S0-86, S0-87): the second of three parts.

## CHANGELOG

### Added

- B30: `Card` gains an outlined form (a 1 dp outlineVariant border, no shadow), `TripCard` a null seats count (no
  seats chip, the driver row reads "name, Verified"), `WhereToCard` takes children drawn above the Where to? field,
  and `useHome` reads `get_home` on each focus of Home (10 s limit, aborted when left). Home's screen uses them in
  the next part.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                                        |
| --------------- | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B30  | Cloud thread (Claude Sonnet): split Home's shared UI out of the lane's B30 Home rows part, rebuilt on main; the `trip.card.driver.verifiedOnly.a11y` key moved here. |
