# Decisions log

> Sources: 09 §9.5 (supporting records); `CLAUDE.md` (Logging: decisions go here or in an ADR, never silently); `docs/design/00-DESIGN-INDEX.md` `## Step 0 log`; `BUILD-STEPS.md` B01, B05. Written at: every step that takes a smaller decision.

The smaller decisions, every answer-triggered (AT) step's outcome, every accepted item, and 07's UD-READY signature (09 §9.5). Architecture decisions go to an ADR in [`docs/adr/`](adr/README.md). One line per decision, newest last, with a pointer to where it is recorded in full.

The Step 0 decisions S0-1 … S0-139 are recorded in `docs/design/00-DESIGN-INDEX.md`, `## Step 0 log`. This log starts with the last Step 0 decisions.

| Date            | Id        | Decision                                                                                                                                                                                                                      | Recorded in full                                                                   |
| --------------- | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Fri 16 Oct 2026 | S0-140    | Section 13, "Admin console", locked; Step 0 complete (13 of 13 UI sections locked)                                                                                                                                            | index `## Step 0 log`, S0-140                                                      |
| Fri 16 Oct 2026 | S0-141    | First run gains a short "About you" page for the faculty and the campus, skipped when the USJ sign-in gave both                                                                                                               | index `## Step 0 log`, S0-141                                                      |
| Fri 16 Oct 2026 | S0-142    | The old drawings brought up to date with the later rules (no rule changed); S0-142b: no grey line under the "Every week" switch                                                                                               | index `## Step 0 log`, S0-142                                                      |
| Fri 16 Oct 2026 | S0-143    | Account deletion can always be started; what settles on its own schedules the deletion; open points settled before B43                                                                                                        | index `## Step 0 log`, S0-143; 03 §3.18; 05 M61; 08 §20.11                         |
| Fri 16 Oct 2026 | S0-144    | Build-plan notes from the skill-pack review folded into the step cards; no rule changed                                                                                                                                       | index `## Step 0 log`, S0-144; `docs/design/research/13-skill-packs-assessment.md` |
| Sat 17 Oct 2026 | S0-145    | Two tracks: B01–B04 start now; the rest of B00 is finished alongside, and UD-READY is signed before B05                                                                                                                       | index `## Step 0 log`, S0-145                                                      |
| Sat 17 Oct 2026 | S0-146    | Two-model reviews on every PR (Claude and Codex); every finding proven before it changes code; at most two rounds; the student does not read PRs                                                                              | index `## Step 0 log`, S0-146; 09 §1.2                                             |
| Sat 17 Oct 2026 | S0-147    | No brand fallback: USJ's brand is used directly, on the student's report of USJ's verbal approval; the trademark line goes in `NOTICE`                                                                                        | index `## Step 0 log`, S0-147                                                      |
| Sat 17 Oct 2026 | S0-148    | Claude merges a reviewed PR itself (squash) once every check is done; tags, releases, deploys, secrets, accounts, payments and e-mails stay the student's                                                                     | index `## Step 0 log`, S0-148; 09 §2.9                                             |
| Sat 17 Oct 2026 | B01 split | B01 is split into B01a (the repository rails) and B01b (the docs); B02 depends on B01b (the student: "B01a + B01b (Recommended)")                                                                                             | `BUILD-STEPS.md` B01                                                               |
| Sat 17 Oct 2026 | S0-149    | The repository copies of the design records leave out the employer's name and write sample USJ addresses as `<login>@…` and the organiser's as `<organiser>@…`; every design source and render is kept (never `node_modules`) | index `## Step 0 log`, S0-149; [`design/README.md`](design/README.md)              |
| Sat 17 Oct 2026 | B01b      | The build tools of B01b (`yaml`, the pinned pandoc image) are recorded in ADR 0001, so that ADR 0002 and 0003 keep the subjects 09 §9.5 gives them (environments, the iOS lane)                                               | [ADR 0001](adr/0001-workspace-toolchain.md)                                        |

## UD-READY signature

TODO(docs): 07's UD-READY signature (07 §12.6), recorded here when the student signs it, before B05 (index S0-145; `BUILD-STEPS.md` B05).

## Answer-triggered steps

Two have fired during Step 0, as the design records:

- AT-1 fired Wed 7 Oct 2026 (ADD-AUTH): the addendum allows local or free Entra sign-in for design and pre-selection, so branch B (our own Entra test directory) is the path; the app registration and the wiring keep their slot after B48 (09 §10.3).
- AT-3 fired Sat 17 Oct 2026 (S0-147): USJ's brand is used directly, with no fallback (`BUILD-STEPS.md`, the S0-147 row of its change table).

TODO(docs): the outcome of each other answer-triggered step (AT-2, AT-4 … AT-7) when its trigger fires or its default applies (09 §10.3, §9.5).
