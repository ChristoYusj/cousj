# b27-places-client

B27 part W2c-1: the pin picker's two lists in the app's client (`listPlaces` and `getMyRecentPins`, with
`parsePlaces` and `parseRecentPins`), for 05 M17's Common spots and Recent. B27's status line does not move here: the
lists in the picker's sheet (W2c-2) come next.

## CHANGELOG

### Added

- B27 (part W2c-1, the pin picker's lists in the app's client): `listPlaces(campusId)` and `getMyRecentPins()` in
  `@cousj/api-client` read the Common spots of a campus and the member's last points, and `parsePlaces` and
  `parseRecentPins` in `@cousj/schemas` parse the answers (a place's id, name, kind and point; a recent point's
  label, point and date last used; at most three recent points), dropping every other key.

## AI-USAGE

| Date            | Step | What was done                                                                                                      |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------ |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Sonnet): listPlaces and getMyRecentPins in the api client and their schemas, for M17 (W2c-1). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                          | Source          |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part W2c-1). `parsePlaces` and `parseRecentPins` keep only what M17 shows or hands back (a place's id, name, kind, point; a recent point's label, point, date) and drop the place's locality and district. A list with one malformed row is null as a whole. A place of kind `campus_gate`, a repeated place id or a fourth recent point is refused, since the server sends none. | 05 M17 as built |
