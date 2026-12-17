# b30-home-read

Home's typed read of get_home (B30, 05 M11 Reads; S0-86, S0-87): the first of three parts of Home's next ride and
attention line.

## CHANGELOG

### Added

- B30: Home's typed read. `parseHome` (@cousj/schemas) parses get_home's answer: the caller's first name, the next
  occurrence within 7 days (a trip driven or a seat held, as list_my_trips' row) and the counts of requests to
  answer, invites and trip changes; an unknown key is dropped and a malformed answer is null. `getHome`
  (@cousj/api-client) calls it. Home's screen uses it in a later part.

## AI-USAGE

| Date            | Step | What was done                                                                                                                                               |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B30  | Cloud thread (Claude Opus): split Home's typed read out of the lane's B30 Home rows part, rebuilt on main (booking states shared with B36's My trips read). |
