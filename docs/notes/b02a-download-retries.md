# b02a-download-retries

CI downloads and the Semgrep image pull retry a passing outage instead of failing the job.

## CHANGELOG

### Fixed

- CI (B02a): `tools/ci/fetch-tool.ts` retries a download that answered a 5xx or a 429, or whose connection failed,
  3 times with a growing wait (5, 15 and 45 s); a 404 still fails at once, and the SHA-256 check is unchanged.
  `tools/ci/semgrep.ts` pulls the pinned image itself, by its digest, through mirror.gcr.io first and Docker Hub
  after, retried 3 times (10, 30 and 60 s), and both docker runs then use `--pull=never`: auth.docker.io's 429s had
  failed every static job (Wed 16 Dec 2026).

## AI-USAGE

| Date            | Step | What was done                                                                                                                                        |
| --------------- | ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wed 16 Dec 2026 | B02a | Cloud thread (Claude Opus): tests first (a local 5xx/429 server, a planted docker), retries for fetch-tool's downloads and the Semgrep image's pull. |

## decisions-log

| Date            | Id  | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Recorded in full                                |
| --------------- | --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Wed 16 Dec 2026 | ci  | Decided by Claude (technical; the coordinator asked for the fix, Wed 16 Dec 2026). The pinned Semgrep image is pulled through mirror.gcr.io (Google's public cache of Docker Hub) before Docker Hub, by the same digest: docker checks the digest on every pull, so the mirror can serve that image or nothing, and the pin in `tools/ci/versions.json` is unchanged. Retries cover only a passing outage (5xx, 429, a failed connection); a 404, a SHA-256 mismatch, a missing Docker or a time limit fail at once, as before. Not taken: a daemon-wide `registry-mirrors` setting in the workflow (it would change every job's Docker, and the PC's Docker is the student's). | `tools/ci/fetch-tool.ts`, `tools/ci/semgrep.ts` |
