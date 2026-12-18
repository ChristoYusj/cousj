# b52-dg-11-synthese

B52: draft of deployment guide chapter 11 and the French « Synthèse » of the DG, written from the scripts, the compose files, the vendored Supabase files and the design.

## CHANGELOG

### Added

- B52: DG chapter 11 (upgrades, patching and key rotation: the monthly OS and image routine, the vendored Supabase compose bump with `supabase-docker-diff.sh` and upstream's `upgrades.json`, what a PostgreSQL major upgrade needs, the app's yearly upgrade and the `app.min_version` gap, certificates, and the rotation of each secret with its state) and the DG's French « Synthèse ». Drafts: lines that need a real run are marked UNVERIFIED, and what the design asks for and the repository lacks (the five runbooks, the Trivy scan, a rotation procedure for the Supabase key set and the database passwords, the re-hash of bans, the `rpc-compat` check, the console route for `app.min_version`) is marked NOT BUILT. Chapters 03 and 15 now point at chapter 11. They wait for B108's rehearsal.

## AI-USAGE

| Date            | Step | What was done                                                                                                 |
| --------------- | ---- | ------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B52  | Cloud thread (Claude Sonnet): DG chapter 11 and the French « Synthèse » from the scripts. Opus critique next. |
