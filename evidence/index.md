# Evidence index

Every clip and artifact kept outside the repository (design 09 §2.4, §9.5): its step, date, commit, SHA-256 and
place in the archive. Small text evidence sits beside this file in `evidence/steps/<step>/`. Each step's record
(its test outputs, pass log, review record and Definition of Done) is `evidence/steps/<step>/record.md`, made
from `evidence/steps/TEMPLATE.md` (S0-163). Design 09 §2.4 names the record of a pull request that is not the
step's own; the grouped dependency pass's record is `evidence/deps/<gate>.md`.

The archive is a folder beside the repository on the student's PC (`C:\dev\cousj-archive`) until B21 settles
where it lives (09 OQ-ST-05).

| Step | Date            | Commit    | What                                                                                                                                                                               | SHA-256                                                            | Archive                      |
| ---- | --------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------- |
| B04d | Tue 10 Nov 2026 | `f96ab7f` | The development build on the borrowed phone (Infinix X6887, Android 16): cleared state, Expo's launcher, the dev server over USB, the first-run notice, the About stub (30 s clip) | `b752f3448255c14757a09fa583418088fbd65cb4cf9647806c8185014d22549a` | `b04d/b04d-phone-launch.mp4` |
