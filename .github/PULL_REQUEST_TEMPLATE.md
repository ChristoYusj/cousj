## Step

<!-- Step ID and title from docs/steps.md, e.g. B33 Requests and invites. One step per PR. -->

Step:
Closes #
Design: <!-- the design sections and other-section steps this implements, e.g. 03 §4.4, 04 C-3, 05 MOB-09 -->

## Goal and scope

<!-- 2-4 lines. List anything deliberately left out. -->

## Brief and concept rows

<!-- rcm.yaml row IDs this PR advances -->

## Tests first (pass 1)

Red output of the first test commit (trimmed to the failing assertions):

```text

```

Green output of `pnpm verify` on the final commit (summary line of every suite):

```text

```

## Pass log

- [ ] Pass 1 build: tests red → green
- [ ] Pass 2 review: Claude `/code-review high` and an independent Claude reviewer's second review (S0-162); every finding proven by a test or a command, then fixed or recorded (list them)
- [ ] Pass 3 verify: regression, compatibility, accessibility, security (below)
- [ ] Pass 4 document and evidence
- Review rounds (at most two): <!-- findings, their evidence, and the pass each one sent the PR back to -->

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

- [ ] C1 `ci-ok` green on the final commit
- [ ] C2 Latest nightly on main green (link), or this PR ran the E2E lane (link)
- [ ] C3 No test deleted, skipped or weakened; quarantine only per §4.11

### D. Compatibility (tier: T-min / T-std / T-full)

- [ ] D1 Borrowed Android phone: changed screens checked (model + Android version)
- [ ] D2 Emulator: changed Maestro flows green (output)
- [ ] D3 T-std when required: small screen, font 2.0, landscape, iOS simulator lane (links)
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
- [ ] F4 Security-critical (label): `/security-review` and the independent reviewer's cross-check of each finding attached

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
- [ ] G2 rcm.yaml evidence paths; docs/steps.md; CHANGELOG "Unreleased"
- [ ] G3 All strings are i18n keys; key check green

### H. Evidence

- [ ] H1 Demo clip (UI steps) or N/A (backend): link + SHA-256 in evidence/index.md
- [ ] H2 Every output above is pasted from a real run

## Phone check (over USB)

<!-- Device, build, what was checked, result. -->

## Notes for the reviewer

<!-- Risks, follow-ups, questions. -->
