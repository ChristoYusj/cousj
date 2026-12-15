# ADR 0019: the staging deploy gate, automatic after every change to main until rc.1 (B16b)

- **Status:** accepted, Tue 15 Dec 2026 (the gate: the student's choice of Tue 15 Dec 2026; the rest:
  Claude's technical calls, logged here)
- **Step:** B16b (deploy workflow, preflight and the deploy gate)
- **Design:** 01 §5.4.5; 09 §5.7; ADR 0017; BUILD-STEPS B16 (Q39)

## Context

Q39 (Thu 26 Nov 2026) planned a manual gate: deploys only from `main`, started by the student's GitHub
login with the commit typed in, and GitHub's own approval too. On Tue 15 Dec 2026 the student chose
automatic staging deploys after each change lands on `main`, until their rc.1 tag; catching a bad change is
Claude's job (checks before, a smoke test and a rollback after). Release (production) keeps the student's
approval click. Merges now also come from the `land` workflow, whose token starts no push workflow.

## Decision

1. **`.github/workflows/deploy-staging.yml` runs on** a push to `main`, a `repository_dispatch` of type
   `deploy-staging` that `land` sends right after its merge (it carries no commit: the job deploys `main`'s
   current head, read from the API), and a manual dispatch (`main`'s head, or a given commit of `main`).
   GitHub starts a workflow for a `repository_dispatch` made with a job's own token, unlike a push (GitHub
   Docs, "Events that trigger workflows", searched Tue 15 Dec 2026; UNVERIFIED until the first landing after
   B16c). The dispatch needs only `contents: write`, which `land` already holds for its merge.
2. **It is off until the host is ready:** the job runs only when the repository variable `STAGING_DEPLOY`
   is `on`. The student sets it at B16c, so no merge before then waits on an approval for a host that is
   not there.
3. **The safety net is on the host**, in `infra/scripts/deploy.sh` (ADR 0017): only a commit of `main`;
   `preflight.sh`; a pre-deploy dump; `smoke.sh`; the previous release back on any failure. The runner runs
   no repository code and no third-party action: it resolves one SHA and asks the host over SSH to deploy it.
4. **One key, one command.** The `staging` environment holds `STAGING_SSH_KEY`, `STAGING_HOST` and
   `STAGING_KNOWN_HOSTS` (the host key, pinned; `StrictHostKeyChecking=yes`). The key's `authorized_keys`
   line forces `sudo -n /opt/cousj/bin/deploy.sh`, and sudo allows that one script
   (`docs/runbooks/staging-host.md`). The environment allows the branch `main` only, so a copy of the
   workflow edited on another branch and dispatched there never gets these secrets; the job's
   `github.ref == 'refs/heads/main'` condition only keeps main's copy from deploying on another ref.
   A failed dispatch after a landing leaves a comment on the PR (merged, deploy not started).
5. **One deploy at a time**, in order (`concurrency`, never cancelled halfway).
6. **No zizmor suppression.** A `workflow_run` trigger on `land` was the first draft; zizmor flags it
   (`dangerous-triggers`), and the repository allows one inline zizmor suppression only
   (`tools/ci/gate-wiring.test.ts`), so the dispatch from `land` replaced it. Anyone who may send a
   `repository_dispatch` can already push branches; the most it does is redeploy `main`'s head.
7. **The environment's required reviewer** stays until B16c's first deploy; then the student removes it
   (their choice of Tue 15 Dec 2026) and puts it back at rc.1. Release keeps its reviewer. The
   environment's branch rule (`main` only, item 4) stays throughout.
8. **`staging-e2e`** (the nightly reset key, 09 §5.7) is made with its first user, the staging demo reset
   (B23), not here: nothing uses it yet.

## Consequences

- Every change to `main` reaches staging within minutes once `STAGING_DEPLOY` is `on`, including docs-only
  changes (the deploy is idempotent; Realtime, Auth and the functions restart briefly).
- A failed deploy fails the run, and the host stays on the previous release.
- `preflight.sh` now also refuses an environment file line that is not a comment, a blank or `NAME=value`.
