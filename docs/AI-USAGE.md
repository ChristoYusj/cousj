# AI-assistance disclosure

> Sources: 09 §2.8 (AI assistance is disclosed here, not in commit trailers), §9.5 (supporting records); `CLAUDE.md` (What this repository is; Logging); `BUILD-STEPS.md` AT-6; 07 §12.4 (the prompt log); `docs/design/00-DESIGN-INDEX.md` (the dates of the design records). Written at: every session.

CoUSJ is built by a solo student with Claude Code as the AI pair (`CLAUDE.md`). The default for AI use is "allowed with disclosure": this file and a line in the deck (`BUILD-STEPS.md` AT-6). If USJ says on its own that AI-assisted development is not allowed, AT-6 applies: Claude stops writing code that day.

How AI is used:

- **Claude Code** writes the design, the code, the tests and the docs, following the step loop of `CLAUDE.md` and design 09.
- **Codex** (OpenAI's CLI `@openai/codex`, pinned, read-only) gives the second, independent review of every PR (index S0-146; ADR [0001](adr/0001-workspace-toolchain.md)).
- Every finding of either model is proven by a failing test or a real command output before it changes code; the two models agreeing is never evidence (index S0-146).
- The student makes the decisions recorded in the design (the `## Step 0 log` of the index) and in [`docs/decisions-log.md`](decisions-log.md); signs, approves deploys, tags and releases; and does every action that needs an account, a payment, a secret, an e-mail or an outside person (`CLAUDE.md`, index S0-148).

## Sessions

One line per session: date, step, what was done (`CLAUDE.md`, Logging). The Step 0 sessions were not recorded one by one, so they share one line; the design index's `## Step 0 log` dates each decision.

| Date                         | Step | What was done                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------------- | ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Fri 25 Sep – Sat 17 Oct 2026 | B00  | Design sessions (Step 0): the brief captured (Fri 25 Sep), the research, APP-CONCEPT v2, the technical design 01–09, the 13 UI sections and the decisions S0-1 … S0-148 (index `## Step 0 log`)                                                                                                                                                                                      |
| Sat 17 Oct 2026              | B01a | The repository rails (`CHANGELOG.md`)                                                                                                                                                                                                                                                                                                                                                |
| Sat 17 Oct 2026              | B01b | The docs: the skeleton, the concept and design records, the docs generators and checks, docs:pdf; two review rounds (Claude and Codex), every finding proven by a failing test and fixed                                                                                                                                                                                             |
| Sat 17 Oct 2026              | B02a | The CI merge gate: seven researchers verified the Action pins, tool checksums, Dependabot, SBOM, licence and Semgrep facts; the student split B02 (S0-151); workflows, checks and the tool installer, test-first                                                                                                                                                                     |
| Sat 17 Oct 2026              | B02b | The scanners: Semgrep, osv-scanner, pnpm audit, Dependabot, nightly and weekly skeletons, the SBOM ADR; the student asked for plain explanations, now given with every question. Sun 18 Oct: the live proofs (Semgrep red on a planted eval; osv-scanner and pnpm audit red on a vulnerable lockfile), two review rounds with Codex (one fix, one policy kept strict by the student) |
| Sun 18 Oct 2026              | B02c | The licence check and the coverage floor; the goal mode: working on with the recommended options while the student is away, every choice recorded in the decisions log                                                                                                                                                                                                               |
| Sun 18 Oct 2026              | B03a | B03 split (S0-153); the local Supabase stack, the baseline platform migration, the db job, splinter fetched at a pinned commit, stack-parity and the SQL conventions                                                                                                                                                                                                                 |
| Sun 18 Oct 2026              | B03b | B03b split (S0-154); the helpers, the enums, app_settings and get_public_config with 55 pgTAP tests written first                                                                                                                                                                                                                                                                    |

## Prompt log for generated images

TODO(docs): the prompts of any generated image made for material outside the app, such as the deck and the demo video (07 §12.4; the app has no illustrations since S0-59).
