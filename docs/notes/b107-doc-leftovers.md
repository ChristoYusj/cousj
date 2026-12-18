# b107-doc-leftovers

Three small leftovers from the DG and IG drafts (B106, B107): a stale sentence in DG chapter 11, a misleading compose comment, and a missing row in IG chapter 10. B107 stays `planned`, so there is no status fragment.

## CHANGELOG

### Fixed

- DG chapter 11, backup credentials row: dropped the sentence that said `backups.md` still tells the operator to delete the old SAS's access policy (it no longer does; `backups.md` already says an ad-hoc SAS has no access policy and that rotating the signing key is what ends it), and said that rotating the key first cannot be undone.
- `infra/compose/docker-compose.dev.yml`: the Keycloak comment no longer tells the reader to set `KC_HOSTNAME` and `GOTRUE_CALLBACK_URL` to the PC's LAN name for a phone. A phone on the local stack is NOT BUILT (IG chapter 06, section 6.8). Comment only, no change of behaviour.
- IG chapter 06, section 6.8: dropped the sentence that described the compose comment as telling the reader to set those two values; it now says the comment agrees.
- IG chapter 10 (clean up): the list of files the guide made now includes the generated `apps/mobile/android/` folder.

## AI-USAGE

| Date            | Step | What was done                                                                                  |
| --------------- | ---- | ---------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B107 | Cloud thread (Claude Sonnet): the three doc leftovers (DG 11 SAS row, compose comment, IG 10). |

## decisions-log

| Date            | Id   | Decision                                                                                                                                                                                                                                                                                                                | Recorded in full                                                                                       |
| --------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B107 | Decided by Claude: `docs/runbooks/backups.md` already carries the right SAS wording on main (checked by content), so only DG chapter 11's stale pointer to it is fixed. The same "set `KC_HOSTNAME` for a phone" advice in `infra/keycloak/README.md` is left for its own change, since that path is security-critical. | docs/dg/11-upgrades-patching-rotation.md, infra/compose/docker-compose.dev.yml, docs/ig/10-clean-up.md |
