# b30-campus-points

The read of each active campus's point (B30, JD2 part 2a; 05 M11): the data behind Home's campus map.

## AI-USAGE

| Date            | Step | What was done                                                                          |
| --------------- | ---- | -------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B30  | Cloud thread (Claude Sonnet): tests first, `parseCampusPoints` and `listCampusPoints`. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Source                        |
| --------------- | --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| Fri 18 Dec 2026 | B30 | Decided by Claude: no client read carried a campus's point (`listCampuses` drops it), so Home's map reads it from the `campuses` table itself, which `campuses_select` already lets every member read whole (02 §6.14; `docs/data-inventory.yaml` already lists `location`, visible to members). `listCampusPoints` in `@cousj/api-client` selects `id,code,short_name,location` of the active rows by `sort`, and `parseCampusPoints` in `@cousj/schemas` reads the column as PostgREST gives a `geography(Point)`: hex EWKB, or a GeoJSON Point (the real answer's form is not yet seen on a running stack, so both are read; anything else, or a point off the globe, makes the list refused as a whole). No migration, no new column or policy. | campus-points.test, trip.test |
