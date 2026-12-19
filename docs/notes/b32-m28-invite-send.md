# b32-m28-invite-send

B32 M28 part P4a: the driver's Invite as a hook and its API call; the button and the trip line follow in P4b.

## CHANGELOG

### Added

- B32 (M28 part P4a): the app can send a driver's invite to a matching passenger on a fresh quote, asking "Invite anyway?" only when the stop would break the driver's promise.

## AI-USAGE

| Date            | Step | What was done                                                                            |
| --------------- | ---- | ---------------------------------------------------------------------------------------- |
| Sat 19 Dec 2026 | B32  | Cloud thread (Claude Sonnet): `createInvite`, `useInviteAction`, `dropPin`; tests first. |
