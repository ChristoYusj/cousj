# Note files

A pull request no longer edits `CHANGELOG.md`, `docs/AI-USAGE.md`, `docs/decisions-log.md` or
`docs/steps-status.yaml` by hand. It writes its own note, `docs/notes/<name>.md`, holding the rows it would have
added there (the towncrier and changesets pattern; decisions log, Wed 16 Dec 2026). Parallel pull requests then never
touch the same file, so the merge queue does not eject them for a conflict on a log.

- `<name>` is kebab-case and unique: the step and a short topic, such as `b30-home-card`. One note per pull request.
- A note that has landed is never edited. A correction is a new note (a dated correction row).
- `pnpm docs:fold` (a small fold pull request, now and then, and before each gate's records) appends every landed note
  to the logs in landing order, applies the status fragments, formats the logs, runs `docs:gen` and deletes the
  notes. Until a fold, `docs/steps.md` shows the status before the notes; the checks that name steps read the notes
  too.
- `pnpm docs:check` refuses a note that does not parse or does not fit its log, two notes that set one step field to
  different values, a landed note that was edited, and any row or status written into the logs by hand. Only a fold
  may add rows there: exactly the rows of the notes it deletes. A row the logs already hold may still be reworded in
  place, and never dropped (`tools/docs/shared-logs.ts`).
- A branch that wrote rows into the logs by hand runs `pnpm docs:adopt <name>`: its rows move into a new note and the
  logs lose them.

## The format

A title and a short description may come first. Then one section per log, each holding only rows. Leave out the
sections a pull request does not need.

````markdown
# b30-home-card

Home's next-trip card (B30).

## CHANGELOG

### Added

- B30: Home's next-trip card, with the trip on its second line.

## AI-USAGE

| Date            | Step | What was done                                   |
| --------------- | ---- | ----------------------------------------------- |
| Wed 16 Dec 2026 | B30  | Cloud thread (Claude Opus): the next-trip card. |

## decisions-log

| Date            | Id  | Decision                                           |
| --------------- | --- | -------------------------------------------------- |
| Wed 16 Dec 2026 | B30 | Decided by Claude: the card hides on a quiet week. |

### Answer-triggered steps

- AT-2 fired Wed 16 Dec 2026: …

## steps-status

```yaml
steps:
  B30:
    status: done
    notes: 'parts 1 to 3 landed'
split:
  B30:
    - id: B30c
      title: 'Home card'
```
````

- `## CHANGELOG`: list items under `### Added`, `Changed`, `Deprecated`, `Removed`, `Fixed` or `Security`; they go
  under `## [Unreleased]`.
- `## AI-USAGE`: rows of the Sessions table (the header and separator rows are optional), one per session.
- `## decisions-log`: rows of the decisions table, with as many cells as its header; under
  `### Answer-triggered steps`, list items for that section.
- `## steps-status`: one `yaml` block with `steps` (each step's `status`, `pr` or `notes`, as
  `docs/steps-status.yaml` holds them) and `split` (new parts, appended to the step's list).
