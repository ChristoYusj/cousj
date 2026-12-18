# b107-ig-06-synthese

B52 (the installation guide's draft; B107 completes and proves it): installation guide chapter 06 (run the app) and the guide's French « Synthèse », the guide's French cover subtitle, and the GlitchTip, Sentry and `observability` rows still left in design 01. B52 and B107 stay `planned`, so there is no status fragment.

## CHANGELOG

### Added

- B52: installation guide chapter 06 (run the app: the Android toolchain and an emulator, the app's three public build values, `pnpm android:device`, the dev server and the three `adb reverse` ports, signing in as a seeded persona, what the local stack lacks, and why a physical phone on the local stack is NOT BUILT). The guide's French « Synthèse » and its French cover subtitle (« Guide d'installation »). None of it was run: unverified or unbuilt points are marked UNVERIFIED or NOT BUILT, and the guide is not yet walked on a clean machine (B107).

### Fixed

- Design 01: the GlitchTip, Sentry SDK, `@sentry/cli` and `observability` profile rows (§3 tables, §5.4.2's folder tree, §5.4.4's profile table and sets, the secrets and backup tables, the licence cost row, the scale-out and sizing tables) now say they are not run, as ADR 0017 decides; the "full profile" figure is stated as about 4.6 GB without GlitchTip.

## AI-USAGE

| Date            | Step | What was done                                                                                                                           |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Fri 18 Dec 2026 | B52  | Cloud thread (Claude Sonnet): IG chapter 06, the IG French Synthèse and subtitle, and the design 01 GlitchTip rows. Opus critique next. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Recorded in full                                                                           |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Fri 18 Dec 2026 | B52 | Decided by Claude, on the coordinator's ruling of Fri 18 Dec 2026: IG chapter 06 documents the emulator route against the local stack (three `adb reverse` ports: 8081, 54321, 8080) as UNVERIFIED, and states that a physical phone on the local stack is NOT BUILT, because `supabase/config.toml` fixes the Keycloak `url` and `redirect_uri` to `127.0.0.1.sslip.io` and no `KEYCLOAK_ISSUER_URL` or `scripts/lan-host.sh` exists. The code change (a LAN issuer for the CLI stack) is a separate infrastructure step. The IG's French cover subtitle is « Guide d'installation ». Design 01's remaining GlitchTip, Sentry SDK and `observability` rows are amended as dropped (ADR 0017); left for a separate change: the `@sentry/cli` entry of `security/licence-exceptions.yaml` (a check's configuration), the licence row of §3.1's source list and the Oracle option's text, which the staging host (ADR 0017) makes moot. | docs/ig/06-run-the-app.md, docs/ig/synthese.fr.md, docs/design/01-architecture.md §3, §5.4 |
