# b27-pin-route

B27 part 2a: the pin picker's route (`(app)/pin.tsx`, M17) wired to the point check. B27's status line does not
move here: "Use my location" and the privacy tip's count (part 2b) are still to come.

## CHANGELOG

### Added

- B27 (part 2a, the pin route): M17 opens at `/pin?purpose&direction&campus`, asks trip-quote's pin mode for the
  point under the pin once the map has rested for 400 ms (the older ask is aborted when it moves), shows the place
  and the drive time to or from the campus, or the refusal's words, and Confirm hands the road point back to the
  page that opened it.

## AI-USAGE

| Date            | Step | What was done                                                                   |
| --------------- | ---- | ------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B27  | Cloud thread (Claude Sonnet): the pin route and its debounced point check (2a). |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Source          |
| --------------- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| Thu 17 Dec 2026 | B27 | Decided by Claude (technical, easy to undo; B27 part 2a). When trip-quote's pin answer has no road point (routing down: `snapped` is null, the drive is the straight-line estimate), M17 shows the place and the drive, no nearest-road line, and Confirm hands back the pin's own point at 5 decimals. A link that is not whole, or a campus that is not an active one, is `invalid_input` and asks nothing. The map opens on Beirut, since the campuses read keeps no location; "Use my location" stays off until part 2b builds its flow. | 05 M17 as built |
