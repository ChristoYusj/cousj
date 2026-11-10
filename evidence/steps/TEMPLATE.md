# Step record

<!--
The step record (S0-163; design 09 §3.2). Copy this file to evidence/steps/<step id, lower case>/record.md on
the step branch, for example evidence/steps/b33/record.md, and fill it in while the step is built. It holds
what the pull request body held before S0-163: the red and the green output, the pass log, the review record
and the Definition of Done. The pull request body only names this file, so nothing is pasted or ticked there.
Every output here is pasted from a real run. Fictitious data only.

record.md is the record of the step's own pull request. Another pull request that carries the same Step: id
uses evidence/steps/<step id, lower case>/<short-slug>.md, and the grouped dependency pass uses
evidence/deps/<gate, lower case>.md (design 09 §2.4). Items that do not apply are marked N/A with a reason.

Rebase the branch on main before pass 3's pnpm verify, and write both SHAs below after that rebase: they are
commits of the branch as it is pushed. If the branch is rebased or rewritten later (main moved, a rewrite),
run pnpm verify again and update both SHAs and the green output before the pull request is opened or the fix
is pushed; the red output stays, only its SHA changes. After the merge a record is never rewritten: a later
correction is appended at its end as a dated line, with the reason.
-->

## Step

<!-- Step ID and title from docs/steps.md, e.g. B33 Requests and invites. One pull request per record. -->

Step:
Issue: #
Design: <!-- the design sections and other-section steps this implements, e.g. 03 §4.4, 04 C-3, 05 MOB-09 -->
Lanes on the pull request: <!-- `e2e`, `ios-lane`, or none: the lanes that run only on GitHub and that this step needs (C2, D3). With one, the pull request is merged by hand, never with auto-merge, once the lane is green (design 09 §2.9). -->

## Goal and scope

<!-- 2-4 lines. List anything deliberately left out. -->

## Brief and concept rows

<!-- rcm.yaml row IDs this step advances -->

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(...)`), full SHA as it is on the pushed branch (after the rebase on main):

Red output of that commit (trimmed to the failing assertions):

```text

```

Verified commit (the last commit that changes anything but this record and the other docs of pass 4), full SHA as it is on the pushed branch (after the rebase on main):

Green output of `pnpm verify` on the verified commit (summary line of every suite):

```text

```

## Pass log

- [ ] Pass 1 build: tests red → green
- [ ] Pass 2 review, round 1: Claude `/code-review high` on the diff and an independent Claude reviewer's second review (S0-162); every finding proven by a test or a command, then fixed or recorded (list them below)
- [ ] Pass 2 review, round 2 on the fixed diff: required when the step is security-critical (design 09 §3.4: a `security-critical` path of `.github/labeler.yml`, the step card's header, or §3.4's list) or when round 1 led to a fix in code that is not a test, a comment or a doc (S0-163); otherwise N/A with that reason
- [ ] Pass 2 `/security-review` with the independent cross-check: required only when the step is security-critical (the same definition); otherwise N/A with that reason
- [ ] Pass 3 verify: regression, compatibility, accessibility, security (below)
- [ ] Pass 4 document and evidence
- Review record (one round, or two; never more): <!-- per round: every finding, its proof (the test or the command, with its output), the fix or where it is recorded, and the pass it sent the step back to -->

## Definition of Done (docs/design/09 §3.2; N/A needs a reason)

### A. Scope

- [ ] A1 Step issue carries the step card
- [ ] A2 Only files this step needs; no drive-by refactor
- [ ] A3 No new dependency, or: ADR + licence line + cost row
- [ ] A4 Design followed; any deviation recorded and the design doc updated

### B. Tests

- [ ] B1 Unit tests (Vitest / Jest + RNTL)
- [ ] B2 pgTAP for every new table, policy, grant, RPC, trigger, job; matrix rows + generated tests in sync
- [ ] B3 Integration test for every new RPC path the app calls
- [ ] B4 Maestro flow (05 §19.2 id) for every new or changed user-visible flow
- [ ] B5 Negative tests: forbidden personas, invalid input, boundaries, rate limits, idempotent replay
- [ ] B6 Golden data changed only with a written reason

### C. Regression

- [ ] C1 `pnpm verify` green on the verified commit (output above); `ci-ok` on the pull request's head commit is the merge gate (S0-148), checked by GitHub at merge and not pasted here
- [ ] C2 Latest nightly on main green (link), or this step runs the E2E lane on its pull request (the `e2e` label, named in the PR body): the pull request is then merged by hand, never with auto-merge, once the lane is green, and the lane's run link goes in a PR comment
- [ ] C3 No test deleted, skipped or weakened; quarantine only per §4.11

### D. Compatibility (tier: T-min / T-std / T-full)

- [ ] D1 Borrowed Android phone: changed screens checked (model + Android version)
- [ ] D2 Emulator: changed Maestro flows green (output)
- [ ] D3 T-std when required: small screen, font 2.0, landscape (outputs); the iOS simulator lane runs on the pull request (the `ios-lane` label, named in the PR body): the pull request is then merged by hand, never with auto-merge, once the lane is green, and the lane's run link goes in a PR comment
- [ ] D4 Offline / poor network behaviour of changed flows
- [ ] D5 Backend change compatible with the last tagged app build (or app.min_version raised)

### E. Accessibility

- [ ] X1 Role + accessible name on every control; tests query by role and name
- [ ] X2 Targets >= 48 dp; tokens contrast test green; no information by colour only
- [ ] X3 TalkBack pass on changed screens (notes)
- [ ] X4 Console: axe 0 serious/critical; 0 CSP violations

### F. Security and privacy

- [ ] F1 `pnpm security:all` green (summary pasted)
- [ ] F2 Section 08 §23.1 checklist (below) ticked
- [ ] F3 This step's row of section 08 §23 delivered (controls + proof)
- [ ] F4 Security-critical (design 09 §3.4; checked against the label on the PR before any merge, 09 §2.9): the second review round, and `/security-review` with the independent reviewer's cross-check of each finding, recorded above

<!-- 08 §23.1, copied: -->

- [ ] Tests written first; the failing run and the passing run are pasted
- [ ] New table or column → RLS on, matrix rows, `data-inventory.yaml` row (purpose, basis, visibility, retention)
- [ ] New function → `security definer` template, `revoke … from public, anon`, `rpc-matrix.yaml` row, rate limit if user-triggered, idempotency key if repeatable
- [ ] No direct client write added; no `user_metadata`, e-mail or domain in any authorization decision
- [ ] No new permission, SDK or dependency without an ADR (licence, cost, trackers)
- [ ] No secret, real person, phone number, plate or coordinate of a real home in code, fixtures, screenshots or logs
- [ ] Logs and notifications checked for personal data
- [ ] Dossier section and the 08 §2 matrix evidence path updated

### G. Docs

- [ ] G1 Docs per 09 §3.6; generated docs regenerated
- [ ] G2 rcm.yaml evidence paths; docs/steps.md (the step's `status` in docs/steps-status.yaml; from B05 on, not its own `pr:`); CHANGELOG "Unreleased"
- [ ] G3 All strings are i18n keys; key check green

### H. Evidence

- [ ] H1 Demo clip (UI steps) or N/A (backend): link + SHA-256 in evidence/index.md. The iOS simulator video of a native-affecting step is linked in the PR comment that records the lane run; its row (SHA-256, archive place) is added to evidence/index.md in pass 4 of the next step, which names it on this line of its own record
- [ ] H2 Every output above is pasted from a real run

## Phone check (over USB)

<!-- Device, build, what was checked, result. -->

## Notes for the reviewer

<!-- Risks, follow-ups, questions. -->
