<!--
Short on purpose (the student's decision of Fri 27 Nov 2026; CLAUDE.md, step 8). Open the pull request once the
review and the local checks are done, and not as a draft. At most 40 lines for a normal change, at most 150 for a
critical one. Every output here is pasted from a real run.
-->

## Step

<!-- Step ID and title from docs/steps.md, e.g. B33 Requests and invites. A fix, a dependency pass or a CI change has no issue: delete the Closes line. -->

Step:
Closes #

## Red, then green

<!-- The red output of the tests written first (failing for the right reason). The green proof is ci-ok on the head commit; the step's own suites that ran on the local stack are named in one line. For a UI step: what was seen on the phone or the emulator. -->

## Review

<!-- The size (small, normal or critical) and the paths that decide it. Each finding with its proof and what was done about it. For a critical change: both rounds, /security-review with the independent cross-check, and the lines of design 08 §23 and §23.1 that apply. For a normal change that ships a control of its step's row of design 08 §23: one line on how it is met. What comes after the PR is opened is a comment: an edit of this description starts pr-checks again. -->

<!-- CLAUDE.md "Landing a pull request" (step 10 until 15 Dec 2026): the independent critique's reviewer model (not the author's) and verdict, and any unanswered student-only decision this PR carries out (or "none"). A critique that runs after the PR is opened goes in a comment. -->

Critique:

## Note

<!-- The path of this pull request's note, docs/notes/<name>.md (docs/notes/README.md): its CHANGELOG line, AI-USAGE row, decisions-log rows and steps-status fragment. The shared logs are never edited by hand; a fold pull request (pnpm docs:fold) says so here instead. -->

Note:

## Labels

<!-- One line per label on this PR, with its reason: `security-critical` (the labeler adds it from the .github/labeler.yml paths; it is added by hand only when the change is critical by its card, its subject, a rule file or a check), `e2e`, `ios-lane` (a PR with either is merged only once the lane is green), `docs:n/a` (why no doc changes). Write "none" if there is none. After the `label` job, the labels are read again before any merge. -->

Labels:
