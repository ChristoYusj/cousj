# b31-request-hooks

The passenger's request and withdraw hooks and the ModalSheet (B31, first half of the trip page wiring).

## CHANGELOG

### Added

- B31: the request and withdraw hooks (10 s limit, one idempotency key per thing asked, one send per tap) and the
  ModalSheet that M27 opens in.

## AI-USAGE

| Date            | Step | What was done                                                                                                                               |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Tue 15 Dec 2026 | B31  | Lane L3 (Claude Opus): the request write hooks and ModalSheet, tests first, with Sonnet review rounds 1 and 2.                              |
| Wed 16 Dec 2026 | B31  | Main thread (Claude Opus): the passenger trip page wiring rebuilt on main and split at the hooks and the page, no conflict, diff identical. |
