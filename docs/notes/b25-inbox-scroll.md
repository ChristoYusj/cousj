# b25-inbox-scroll

B25: the inbox keeps its scroll place over M68 (M43).

## CHANGELOG

### Fixed

- B25 (M43): a row that leads nowhere valid shows M68 over the rows instead of in their place, so Back returns to
  the list where it was, with its scroll place and the older pages already loaded.

## AI-USAGE

| Date            | Step | What was done                                                                                                               |
| --------------- | ---- | --------------------------------------------------------------------------------------------------------------------------- |
| Thu 17 Dec 2026 | B25  | Cloud thread (Claude Sonnet): the inbox list stays mounted under M68, test first (red 1 failed), then green; Opus critique. |
