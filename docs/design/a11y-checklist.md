# UD-READY items 4 and 9: screens and accessibility checklist

Draft for the student, Sun 18 Oct 2026. Written from the locked boards (canvas sources S1…S13) as they are on disk today. Nothing in `C:/dev/cousj` or in `ui-design/` was changed.

- **Item 4** (07 §12.6): "every Core mobile screen at F2 with all states (DR-1…DR-14 green), at 360 × 800 and 393 × 852 in each platform's chrome (UI-1)".
- **Item 9** (07 §12.6): "the mock-up-checkable rows of §9.1 are green; the annotations exist".

**Revision r1, Wed 21 Oct 2026.** An independent check found 14 problems; 12 are fixed here and 2 are disputed with evidence (`fixes-r1.md`, same folder, lists every change). r1 also adds the **work list (§7)**: every frame that must be drawn or changed to turn items 4 and 9 green. Line references such as 07:1499 are line numbers in the repo's `docs/design/07-ui-design-system.md` (05 = `05-mobile-app.md`, 02 = `02-data-model.md`, index = `00-DESIGN-INDEX.md`, APP-CONCEPT = `docs/concept/APP-CONCEPT.md`) at the repo's commit 697c600 (see r2 below).

**Revision r2 (final), Wed 21 Oct 2026.** A second check found 6 new problems; all 6 are fixed (`fixes-r2.md` lists every change). (1) D7 asks every state, including long text, 200 % text and 320 dp, on both phones (07:1351), so the work list now draws those on the iPhone too, and long text is a frame of its own (decision r2-1). (2) APP-CONCEPT, which ranks above every S0, asks the full name in every ride context (APP-CONCEPT:44), so the given-name strings that later S0 entries quoted are no longer accepted (r2-2). (3) Stop rows read the short name, no "Verified", and the stop kind and status, in one order (r2-3; a11y-annotations.md P11). (4) The full name on S9-Day#1's plain stop row is now red (M36). (5) The conflict between item 4's "every Core mobile screen at F2" (07:1499) and §12.2's F1 rows is named and decided (r2-6). (6) Every line reference now points at commit 697c600, the repo's HEAD when r2 was finished (the round started at 169ef30 and the branch was then rebased, but `git diff 169ef30 697c600 -- docs/design docs/concept` changes only 07 lines 1073, 1078–1079 and 1081 in place, none of them cited, so every cited line number is the same at both); r1's references fitted 34b17cd, and `r2work/remap.mjs` moved them (07: +1 from old line 1073, +2 from old line 1086; 05: +2 from old line 1875). r2 also closes every open choice with a recorded decision (§6.2, r2-1 to r2-18; §6.3 is now empty) and lists every design-doc amendment the draft relies on in `design-fixes.md`.

## 0. Scope and sources

- Checks: DR-1…DR-14 (07 §12.5) and the §9.1 rows a mock-up can show (07 §9.1; the task names eight of them: headers, labels for icon-only buttons, 48 dp targets, contrast through the token pairs, focus order, no colour-only status, reflow at 320 dp, text at 200 %). §5 below lists every §9.1 row. r1 adds the F2 data rule (demo-facing personas only, 07:1445, 02:2229) as the column "Per".
- Screens: the Core mobile list of 07 §12.2 with the later S0 amendments (retired M04, M05, M05b, M18, M25, M33, M34). **Fidelity per screen (07:1365):** F2 for most; **F1** for M02-D (07:1372) and for M64, M66, M66b, M67 (07:1405; confirmed by S0-145's "B04's About stub (M66b, F1)", index:1453). F1 is "real English copy, real structure, real states listed" (07:1441): the DR rows are D7's done-when for F2 screens (07:1351), UI-1 is for "every F2 screen" (07:1365) and annotations are F2 content (07:1442), so the F1 screens are not scored on them (r1). **The conflict (named in r2):** item 4 itself reads "every Core mobile screen at F2 with all states" (07:1499), while §12.2's table, headed "Fidelity required at UD-READY" (07:1365), sets these five screens to F1 (07:1372, 07:1405). Both lines are in 07. The table wins here: it is the specific per-screen rule that item 4's general wording summarises, M02-D is "not an app screen" (07:1372), and the later S0-145 builds M66b as an F1 stub before the gate is signed (index:1453). Decision r2-6; `design-fixes.md` aligns item 4's wording with the table. The extras X1–X7 (also part of item 4 since S0-26) and the console C-ids are **not** checked here; where an extra shows inside a Core screen (X3 price on M19, X6 amounts on M31 and M40) it is noted.
- Read: 07 §9, §12 (D-steps, §12.2, §12.3, §12.5, §12.6, §12.7), §3.2.5, §3.3, §3.4, §4, §5.5, §5.8, §5.9, §5.10, §8.2–§8.5; 05 §3.2, §3.3, §4.1–§4.10, §13.2, §14 and the M-screen specs; 02 §14.2–§14.3; APP-CONCEPT's accessibility row; 00-DESIGN-INDEX Step 0 log S0-1…S0-157; screen-inventory.md; BUILD-STEPS.md B00; `packages/i18n/banned-words.json`; `packages/design-tokens/tokens.json`; the 61 locked board sources `canvas-src/S1…S13*.src.html`.
- Not used as evidence: the Draft-* and Foundations-* boards (not screens) and the three historical Screen-M11/M23/M26 boards.

## 1. Verdict

| Item | Verdict | Why, in one line each |
|---|---|---|
| 4 | **RED** | No 320 dp and no 200 % frame exists on any locked board (DR-5 red on all 43 F2 screens with frames); no long-content frame (DR-4 red on 29); loading, empty, error or offline frames are missing on 29 screens (DR-3); 6 Core screens have no frame at all (F2: M60, M62b, M63b, M68; F1: M02-D, M66b); most states exist on one phone only (UI-1 red on 31); people who are not demo-facing personas appear on 11 screens (Per); copy fails DR-11 on 12 screens (the given name alone in a ride context on M26, M32, M36, M39, M40, M43, M62, r2; banned words on M17 and M19; plain-space ranges on M13, M29, M43; the expiry line on M27); the Android status bar is missing on four S11 F2 pages; no frame shows the EnvRibbon (DR-14). Of the F1 screens, M64 and M67 meet F1 and M66 lacks its list of states. |
| 9 | **RED** | No accepted annotation exists yet (D12; r2-16 accepts `a11y-annotations.md`, which counts once the lead records it and it covers the new frames, §7.3): no focus order, no live-region or header annotations on any board, so DR-6's "label in the annotation" is red too on the 23 F2 screens with icon-only buttons (DR-6 is red on 25 with M06's and M41's small targets); screen titles are not marked as headers; no landscape, 320 dp or 200 % frame exists; several sheets have no single-pointer way to close; several map screens are drawn without zoom buttons; two rows scroll sideways. Green: contrast (every measured text pair passes), names for icon-only buttons (present in the board source as aria-labels), and status never by colour alone. |

**What turns them green: the work list in §7.** It holds 560 new frames (W1–W560) and 21 changes to existing frames (X1–X21), and §7.3 answers whether `a11y-annotations.md` can be the annotation. The matrix in §3 has the cell-by-cell result; §4 has the evidence per screen; §6 lists the conflicts and the r1 and r2 decisions. Nothing is left for the student to decide before drawing (§6.3); the student can overturn any decision. A few cells are red only until the lead records an exception decided in r2 (r2-5: DR-1 on M11, M16, M19, M28; DR-12 on M02).

## 2. Global findings (each applies to every screen it names)

**G1. No 320 dp frame.** Searched all 61 locked sources: no element 320 px wide, no "320 dp" frame label. The frame index (§8) has 101 Android frames at 360 × 800, 85 iPhone frames at 393 × 852 and 9 component crops (S2, S3-Shell); none at 320. DR-5 is red and §9.1 1.4.10 is "not drawn" for every F2 screen.

**G2. No 200 % text frame.** No board has a frame at a larger text size. What exists is component-level only: S2-Buttons (a label at about 130 %; "Sign in with your USJ account" wraps above about 110 %), S3-ArrivalFit and S3-CardArrival (the trip card's first line "at 2×"), S3-Shell prose ("Requests" no longer fits its 72 dp tab slot at the tab labels' 1.5× cap, "to check in the component library (D4)": an open red of its own, which belongs to item 3; the 200 % frames of M12–M15 in §7.1 will show it). DR-5 is red and §9.1 1.4.4 is "not drawn" for every F2 screen.

**G3. No landscape frame.** §9.1 1.3.4 asks "one landscape screenshot per core screen at UD-READY" (07:1189); none exists.

**G4. No long-content frame.** The longest member name drawn in any frame is 17 characters ("Georges Abi Nader", who is not a persona either, G16); no 40-character name, no wrapped name with its Verified check, no 200-character note, no deliberate 2-line place label. DR-4 is red for every screen that shows names, places or notes.

**G5. No EnvRibbon.** "STAGING · fictitious data" (05 §4.7, 05:515; 07 §5.9, 07:875) appears only on the Draft-* and historical Screen-* boards, on no locked board. DR-14 asks it "in frames of demo builds" (07:1492). The ribbon is one fixed 24 dp bar under the status bar, part of the layout (07:875), so it must be drawn where it changes the layout, including the full-bleed map screens. r1 keeps DR-14 red on every screen until the ribbon is drawn once per top-of-screen layout on both phones (§7, rule 6; decision r1-5).

**G6. No accessibility annotations (D12).** No board carries a focus order, a live-region note, a header annotation or a visible name for an icon-only button. What exists is scattered prose: S1-People "What a screen reader says" (search card, driver row, stop), S3-States ("The screen reader hears 'Loading Trips' once"), S3-Messages (the snackbar "read politely"), S3-Forms (the swap button's name and "the new order is announced"), S4-SignIn (the button's hint "Opens your browser"), S4-FirstRun (the terms box "is a region a screen reader can enter"), S3-MapSheet (the chevron's name, since settled by S0-93). The board HTML does carry roles and names: 625 buttons, 39 radios, 15 switches, 8 checkboxes, 19 links, 4 adjustable, 2 search boxes were found in the frames (controls.txt), with aria-labels on every icon-only button. That is evidence for the "labels" row (§9.1 1.1.1), not an annotation the student can read, so DR-6's second half ("icon-only buttons have a label in the annotation", 07:1484) is red on every screen that has an icon-only button (r1). `a11y-annotations.md` is the proposed annotation set; §7.3 says when it can count.

**G7. Titles not marked as headers.** Only the S4 boards mark their page titles as h1 (M02, M06, M08, M09). The list tabs mark their section headers ("Upcoming", "Past", "To answer", "Sent", "Active") but not the screen title; app-bar titles, sheet titles and map-sheet titles are unmarked everywhere else (05 §14 1.3.1 asks `accessibilityRole="header"` on screen titles and section headers). This is fixed in the annotation, not in the drawing.

**G8. Sheets without a single-pointer way out.** 05 §4.6 `Sheet` and 05 §14 2.5.7 ask "a visible Close button (no drag-only dismissal)", and APP-CONCEPT sets "WCAG 2.2 AA on the core screens" (APP-CONCEPT:100), which includes 2.5.7. Drawn without one: M24 (S6-Post), M27 (S6-Detail#2/#3; S0-95 says "swipe down or back closes it", index:1400), M35 (S8-TripPage#2), M37 (S9-Navigate), M40 (S9-Arrival#0/#1), M41 (S9-Arrival#2/#3), M62 (S11-Safety, both sheets). On the iPhone a swipe is then the only way out. Sheets that have a dismissing button are fine: M07, M11 "How CoUSJ works", M19 price, M28/M29 "…anyway?", M31, M32, M38, M39, M63. **Decided r2-8:** a visible Close button on each of the seven, as 05 §4.6 and 05 §14 2.5.7 write it (X12; D-14). Tap-outside is not taken: no line names it, and a screen reader cannot find it.

**G9. Horizontal scroll rows.** §9.1 1.4.10 allows horizontal scroll only for the quick-reply row, "which has a menu equivalent" (07:1193). Drawn: the day-chip row of M16 and M22 already scrolls on both phones: at 360 dp the fourth chip "Tue 13 Oct" starts at x 332 and is 102 wide, and on the 393 pt iPhone it starts at x 356 and is 111 wide (S7-Time#0–#3, S6-WhereTo#2/#3, S3-Forms#0–#3; `tools/runchips.mjs`, rerun in r1; S7-Route, which timed out in r1, was measured in r2 with a longer timeout, `node r2work/runchips-long.mjs S7-Route`: the same x 332 / 102 wide at 360 and x 356 / 111 wide at 393). Decided r2-13: the chips wrap onto a second line (X14). The quick-reply rows of M42 and M36 scroll with no "More" chevron and no menu (07 §5.8 asks both, 07:863).

**G10. Android status bar missing.** Pixel check of the top 20 px of every 360 × 800 frame: no status bar is visible on S11-Privacy#0/#2/#4, S11-Profile#2, S11-Safety#4, S11-Settings#0/#2/#4 and every S12 Android frame except S12-Comforts#2, a map (the white app bar is drawn over it; S11-Safety#4 and the S12 frames are extras). For the F2 Core screens M44, M58, M59 and M61 these frames are not "in Android's chrome" (UI-1). The S11-Settings frames are the F1 screens M64, M66 and M67, where UI-1 does not apply (07:1365). Every iPhone frame shows its status bar.

**G11. One phone per state.** UI-1 asks every state at 360 × 800 and 393 × 852 (07:1499; D7, 07:1351). Most boards draw a state on one phone only (for example M11 offline and loading on Android, map failed on the iPhone; M12 empty on Android). The UI-1 column marks each screen; §7 lists each missing frame.

**G12. iPhone glass buttons are 44 pt.** Back, the bell, More and Send are drawn 44 × 44 on the iPhone (Apple's size); 07 §3.4 `size.touch.min` asks 48 for every interactive element, "visual can be smaller; `hitSlop` fills the rest". Each has room for a 48 hit area (targets.json), so they are counted green; the build must set the hit slop.

**G13. Contrast passes.** Every visible text in every Core frame was measured against its fill with the WCAG 2.x formula: all ≥ 4.5:1 (≥ 3:1 for large text) except disabled buttons (Continue, Confirm, Next, the offline sign-in button, "Absent · 07:46" before its time: exempt as inactive components) and the phone's own lock-screen text on S10-Push (OS chrome). The fills used are the §3.2.5 pairs (navy 12.84, `onSurfaceVariant` 9.34, the teal seats chip 4.82, `error` 6.46, the strips 13.26). Non-text borders use `outline` (4.49 against 3.0). Fills that match no token are listed under DR-2 of M28 (#F1F1F8), M29 (#F3F3F8) and M42 (#F1F1F6). M26's DR-2 red is different: its "Report trip" link uses the token `teal.ink` (#007A74) where S0-76 wants the navy link colour.

**G14. Copy.** Automated over every frame text: no "students", no "USJ verified", no "≈", no phone number, no "New" tag. Found: "Tip:" on M17 (S6-Pin#0 and the driver's start, S7-Route#2) and "price" on M19 (banned, `banned-words.json` is case-insensitive); time ranges with ordinary spaces instead of thin spaces on M13, M29 and M43 only (S0-63; every other range in a Core frame has U+2009 on both sides, checked over every frame text in r1). **The given name alone** ("Karim"), changed in r2: APP-CONCEPT, which ranks above every design doc and S0, gives another member's "Full name … only inside ride contexts: search results, requests and invites, the trip page, chat" and shortens it only on "Map chips and the stop list" (APP-CONCEPT:44); S0-34 (index:1339), 07 §8.2 (07:1148) and 05 §4.3 (05:424, which lists notification rows and the sentence "Karim Haddad changed Monday's trip") say the same. So every given-name string in a ride context needs the full name, including the ones a later S0 quoted: "Karim changed Monday's trip" (S0-111; M32, M43), the no-show sheets (S0-115; M39), the wrap-up's money line (S0-116) and "Rate Karim" (S0-131; M40), "Also block Karim" and "Karim isn't told who reported." (S0-127; M62); and, as before, "Message Karim" (M26, M36) and "Pickup … with Karim" (M43). None of those S0 entries states a name rule or lists APP-CONCEPT among the docs it changes (their last column). Decision r2-2 replaces r1-7 (D-4; X4). Outside the Core screens, S0-122b's message push titled with the sender's first name (index:1429) is not scored here; it is not a ride context, and it sets itself as an exception to APP-CONCEPT's "generic lock-screen text" (APP-CONCEPT:97), which ranks above it (noted for the lead). M27's "Expires at 07:10 if Karim doesn't answer." must go entirely (S0-109). M06's terms box says "never for profit": that is legal-document text from the server, not an i18n value, so the banned-word check does not apply (M06 DR-11, D-22). Outside the Core frames: plates "B 123456" (S1-People share text, S13-Users) and "M 482913" (S12-Cars) are not the sentinel `X` plates that 02 §14.2 and 09 §4.6 ask for ("plates with the sentinel letter `X`").

**G15. Map screens without zoom buttons.** 05 §4.9 (S0-66) puts the four MapControls above the attribution at peek and half. They are drawn on S3-MapSheet, S3-Messages, S3-States#1, S6-Pin at peek and S7-Route#2 only; absent from every frame of M23 (S6-Results), M28 (S7-Find), M29 (S8-Accept), M36 (S9-*), from M26 on S6-Detail and S8-TripPage, from M17 at half, and from Home. Where absent, pinch is the only zoom (§9.1 2.5.1, DR-9). Home's map is interactive (tapping a campus marker opens M22, 05 M11), so decided r2-12: Home gets zoom in and zoom out above the attribution too (X11).

**G16. People who are not demo-facing personas (added in r1).** 02 §14.3 names the demo-facing personas "the only ones on app mock-ups, accessibility examples and demo scenes": Karim Haddad, Maya Khoury, Rana Nassar, Jad Tannous, Elie Karam, Ziad Hayek, Tarek Daher, Léa Azar and Yara Rizk (02:2229); 07 §12.3 repeats it and allows one exception, "a generated driver with no completed drive, whom search shows without the check" (07:1445). A scan of every frame text (data/*.json, r1) finds: **Rami Fares** on S8-TripPage#0–#2, S8-Changes#1–#3, S9-Day#1, S10-Chats#0/#1, S10-Inbox#0/#1; **Georges Abi Nader**, with the Verified check, on S6-Results#0/#1, S8-Requests#0–#2, S10-Chats#0/#1; **Elie Nassar** on S7-Find#1–#3 and S8-Requests#0/#1; **Nour Saliba** on S8-Accept#2/#3; **Rita Saad** on S8-Requests#0/#1. Rita Saad on S6-Results#0/#1, a driver without the mark in search, is the allowed generated driver. The column "Per" marks the 11 screens; work list X1 replaces them. **Name form (added in r2):** on S9-Day#1 Rami Fares stands in a plain stop row at half, written in full ("Rami Fares / Dekwaneh, by the pharmacy · 07:47"); the stop list shortens the name ("Maya K.": APP-CONCEPT:44; 07 §5.4, 07:749; 05 P3, 05:401), so the replacement persona is written short there (M36 DR-4 and DR-11; X4). The next-stop row above it keeps the full name and the check, as S0-113 draws it ("the numbered passenger with the check", index:1419).

## 3. Matrix (Core mobile screens × checks)

G green · **R** red · ND not drawn · na not applicable. Columns: DR-1…DR-14 (07 §12.5); then the eight mock-up-checkable §9.1 rows the task names (Hdr headers, Lbl labels for icon-only buttons, 48 targets, Ctr contrast, Foc focus order, Col no colour-only status, 320 reflow, 200 text scaling); UI-1 = item 4's "360 × 800 and 393 × 852 in each platform's chrome"; Per = item 4's F2 data rule, demo-facing personas only (07 §12.3, 07:1445; 02 §14.3, 02:2229; added in r1). Screens marked (F1) are F1 at UD-READY (07:1405): their cells are na and §4 gives their F1 verdict. Screens with no frame are listed under the matrix.

| Screen | DR-1 | DR-2 | DR-3 | DR-4 | DR-5 | DR-6 | DR-7 | DR-8 | DR-9 | DR-10 | DR-11 | DR-12 | DR-13 | DR-14 | Hdr | Lbl | 48 | Ctr | Foc | Col | 320 | 200 | UI-1 | Per | red count |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M01 | G | G | G | na | **R** | G | G | G | G | na | G | **R** | G | **R** | na | na | G | G | **R** | G | ND | ND | **R** | G | 5 |
| M02 | G | G | G | na | **R** | G | G | G | G | na | G | **R** | G | **R** | G | na | G | G | **R** | G | ND | ND | **R** | G | 5 |
| M03 | na | G | G | na | **R** | na | G | G | G | na | G | na | G | **R** | na | na | G | G | **R** | G | ND | ND | G | G | 3 |
| M06 | G | G | **R** | na | **R** | **R** | G | G | G | na | G | ND | G | **R** | G | na | **R** | G | **R** | G | ND | ND | G | G | 6 |
| M07 | G | G | na | na | **R** | G | G | G | G | na | G | na | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | G | 5 |
| M08 | G | G | **R** | na | **R** | **R** | G | G | G | na | G | ND | G | **R** | G | G | G | G | **R** | G | ND | ND | G | G | 5 |
| M09 | G | G | na | na | **R** | G | G | **R** | G | na | G | G | G | **R** | G | na | G | G | **R** | G | ND | ND | **R** | G | 5 |
| M10 | G | G | na | na | **R** | G | G | **R** | G | na | G | G | G | **R** | na | na | G | G | **R** | G | ND | ND | **R** | G | 5 |
| M11 | **R** | G | G | **R** | **R** | **R** | G | G | **R** | G | G | G | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 9 |
| M12 | **R** | G | G | **R** | **R** | **R** | G | G | G | na | G | G | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 8 |
| M13 | G | G | **R** | **R** | **R** | **R** | G | G | G | na | **R** | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 10 |
| M14 | G | G | **R** | **R** | **R** | **R** | G | G | G | na | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 9 |
| M15 | G | G | **R** | **R** | **R** | **R** | G | **R** | G | na | G | G | **R** | **R** | **R** | G | G | G | **R** | G | ND | ND | G | G | 9 |
| M44 | G | G | **R** | **R** | **R** | **R** | G | G | G | na | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 8 |
| M16 | **R** | **R** | **R** | **R** | **R** | **R** | G | G | G | na | G | G | G | **R** | **R** | G | G | G | **R** | G | **R** | ND | G | G | 10 |
| M17 | G | G | **R** | **R** | **R** | **R** | G | G | **R** | G | **R** | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 10 |
| M19 | **R** | G | **R** | **R** | **R** | **R** | G | G | G | na | **R** | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 10 |
| M20 | G | G | **R** | **R** | **R** | **R** | G | G | G | G | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 8 |
| M21 | G | G | na | na | **R** | G | G | G | G | na | G | na | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | G | 5 |
| M38 | G | G | na | na | **R** | G | G | G | G | na | G | na | G | **R** | **R** | na | G | G | **R** | G | ND | ND | G | G | 4 |
| M22 | G | G | **R** | **R** | **R** | **R** | G | G | G | na | G | ND | G | **R** | **R** | G | G | G | **R** | G | **R** | ND | G | G | 8 |
| M23 | G | G | **R** | **R** | **R** | **R** | G | G | **R** | G | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 10 |
| M24 | G | G | **R** | **R** | **R** | G | G | G | **R** | G | G | ND | G | **R** | **R** | na | G | G | **R** | G | ND | ND | G | G | 7 |
| M26 | G | **R** | **R** | **R** | **R** | **R** | G | G | **R** | G | **R** | G | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 12 |
| M27 | G | G | **R** | **R** | **R** | G | G | G | **R** | G | **R** | ND | G | **R** | **R** | na | G | G | **R** | G | ND | ND | G | G | 8 |
| M28 | **R** | **R** | **R** | **R** | **R** | **R** | G | G | **R** | G | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 12 |
| M29 | G | **R** | **R** | **R** | **R** | **R** | G | G | **R** | G | **R** | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 12 |
| M30 | G | G | **R** | **R** | **R** | **R** | G | G | G | na | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 8 |
| M31 | G | G | **R** | **R** | **R** | G | G | G | G | na | G | ND | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | **R** | 8 |
| M32 | G | G | **R** | **R** | **R** | G | G | G | G | na | **R** | ND | G | **R** | **R** | na | G | G | **R** | G | ND | ND | G | **R** | 8 |
| M35 | G | G | **R** | **R** | **R** | G | G | G | **R** | na | G | ND | **R** | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | **R** | 10 |
| M36 | G | G | **R** | **R** | **R** | **R** | G | G | **R** | G | **R** | ND | G | **R** | **R** | G | G | G | **R** | G | **R** | ND | **R** | **R** | 12 |
| M37 | G | G | na | na | **R** | G | G | G | **R** | na | G | na | G | **R** | **R** | na | G | G | **R** | G | ND | ND | G | G | 5 |
| M39 | G | G | G | **R** | **R** | G | G | G | G | na | **R** | na | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | G | 7 |
| M40 | G | G | G | **R** | **R** | G | G | G | **R** | na | **R** | G | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | G | 8 |
| M41 | G | G | **R** | **R** | **R** | **R** | G | G | **R** | na | G | ND | G | **R** | **R** | na | **R** | G | **R** | G | ND | ND | G | G | 9 |
| M42 | G | **R** | **R** | **R** | **R** | **R** | G | G | **R** | na | G | ND | G | **R** | **R** | G | G | G | **R** | G | **R** | ND | **R** | G | 11 |
| M43 | G | G | **R** | **R** | **R** | **R** | G | G | G | na | **R** | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | **R** | 10 |
| M58 | G | G | na | na | **R** | **R** | G | G | G | na | G | na | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 6 |
| M59 | G | G | **R** | na | **R** | **R** | G | G | G | na | G | ND | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 7 |
| M61 | G | G | **R** | na | **R** | **R** | G | G | G | na | G | G | G | **R** | **R** | G | G | G | **R** | G | ND | ND | **R** | G | 7 |
| M62 | G | G | **R** | **R** | **R** | G | G | G | **R** | na | **R** | ND | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | G | 9 |
| M63 | G | G | **R** | **R** | **R** | G | G | G | G | na | G | ND | G | **R** | **R** | na | G | G | **R** | G | ND | ND | **R** | G | 7 |
| M64 (F1) | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | 0 |
| M66 (F1) | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | 0 |
| M67 (F1) | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | na | 0 |

Screens with frames: 46 (43 at F2, 3 at F1). Cells: 1104: 340 red, 499 green, 107 not drawn, 158 not applicable.

**Core screens with no frame on any locked board (item 4 red for each):** M02-D Demo identity provider page (Keycloak theme, F1, not an app screen) (not on any locked board; 07 §12.2 lists it among the Core mobile screens at F1 (07:1372), so item 4 needs one F1 frame of it); M68 Not found / unavailable (not redrawn (S0-82 kept it as 05 describes it); no frame on any locked board); M60 Download my data (only its row on M58; no frame); M62b My reports (only its row on Profile; no frame); M63b Blocked members (only its row on Profile; no frame); M66b About / Credits (no frame on a locked board; F1 is required at UD-READY (07:1405), so item 4 needs one F1 frame of it).

**Retired screens (nothing to draw):** M04 Sign-in refused (S0-74: a refused account lands on M02 (drawn there)); M05 Confirm 18+ (S0-77: folded into M06); M05b Faculty and badge (retired Fri 2 Oct 2026 (S0-19, S0-20); faculty and campus now on M06's "About you" page (S0-141)); M18 Time promise and repeat (S0-100: merged into M16); M25 My ride request (S0-99: a card in Requests → Sent (M13)); M33, M34 Repeating trip; weekly seat (S0-111: no pages; Edit and Cancel ask the scope).

## 4. Per screen

Each row: the check, its status, and the evidence (board#frame from §8, or the global finding G-n of §2). "na" rows say why. Each screen ends with its rows of the work list (§7).

### M01 · Boot gate and splash

Frames: S4-SignIn#6 (Android, splash); S4-SignIn#7 (iPhone, slow start "Starting…"); S4-Blocked#2 (iPhone, "We can't reach CoUSJ right now.").

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | only the error state has an action: "Try again" (verb), with Help under it |
| DR-2 | green | tokens only (measured) |
| DR-3 | green | default, slow start and can't-reach drawn; loading = slow start; empty does not apply |
| DR-4 | n/a | no names, places or notes |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | Try again 48 dp, Help text button with room |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | no gestures |
| DR-10 | n/a | no map |
| DR-11 | green | no banned word (checked) |
| DR-12 | **RED** | can't-reach says what to do (Try again) but puts "Help" right under the button, where M12's error puts "Get help" at the bottom (S3-States#2). 05 S-ERR asks "Help (always at the bottom, same place on every error, WCAG 3.2.6)" (05:386) and 07 §9.1 3.2.6 says "Get help" (07:1205): decided r2-10, "Get help" at the bottom (X20; D-20) |
| DR-13 | green | nothing personal shown |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | n/a | no heading drawn; the sentence is the content |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | no icon-only control |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | splash on Android only, slow start and can't-reach on the iPhone only; no state is drawn on both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W1–W8 (8 frames).

### M02 · Welcome and sign-in

Frames: S4-SignIn#0 / #1 (default, both); S4-SignIn#4 / #5 (refused, both); S4-SignIn#8 (Android, cancelled); S4-SignIn#9 (iPhone, offline).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Sign in with your USJ account" |
| DR-2 | green | tokens only; the 13/18 links are S0-76's decided size |
| DR-3 | green | default, refused, cancelled, offline drawn; loading is M03; empty does not apply |
| DR-4 | n/a | no names, places or notes |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | Help link 27–30 × 48 with 15 dp to its neighbour: room for 48 × 48 |
| DR-7 | green | same as the §9.1 1.4.1 row: refused box: icon + text; cancelled: grey text only by design, no error colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | no map (S0-75 removed it) |
| DR-11 | green | copy clean (checked) |
| DR-12 | **RED** | the refused box "This account can't use CoUSJ." does not say what to do next. S0-74 and S0-76 chose this one generic line (index:1379, 1381; 08 §5.4 step 6 forbids a reason), and the button right under it restarts sign-in with the account picker (S0-74): decided r2-5, an exception to record; red until the lead records it |
| DR-13 | green | membership as plain text, once |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | green | the headline is an h1 in the board (S4-SignIn#0, #1, #4, #5, #8, #9) |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | no icon-only control |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | refused box: icon + text; cancelled: grey text only by design, no error colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | cancelled on Android only, offline on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W9–W15, W559–W560 (9 frames).

### M02-D · Demo identity provider page (Keycloak theme, F1, not an app screen)

**NOT DRAWN** (not on any locked board; 07 §12.2 lists it among the Core mobile screens at F1 (07:1372), so item 4 needs one F1 frame of it). Item 4 is red for it until one F1 frame exists; the DR rows, the §9.1 rows and UI-1 do not apply at F1 (07:1351, 07:1365, 07:1442).

Work list (§7): W549 (1 frame).

### M03 · Auth callback ("Signing you in…")

Frames: S4-SignIn#2 (Android); S4-SignIn#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | n/a | no action (spinner screen) |
| DR-2 | green | tokens only |
| DR-3 | green | the screen is itself the loading state; failures land on M02 (drawn there) |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | n/a | no control |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | n/a | no error on this screen |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | n/a | no heading |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W16–W20 (5 frames).

### M06 · First run: "Before you start" (+ "About you", S0-141)

Frames: S4-FirstRun#0 (Android, nothing ticked); S4-FirstRun#1 (iPhone, both ticked); S4-FirstRun#2 / #3 (About you, both).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Continue" |
| DR-2 | green | tokens only |
| DR-3 | **RED** | not drawn: the legal documents loading (M06 reads `get_legal_document`, 05:665; added in r2, decision r2-7), the accept call failing, offline. Continue busy is a component state |
| DR-4 | n/a | no names or places |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | the two tick-box rows are 36 dp and touch each other (Android 472–508 and 508–544; the terms box ends 8 dp above): the first row can reach only 44 dp without overlapping the box or the second row. The board says each keeps a 48 dp hit area; the geometry does not allow it |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | the terms box scrolls; tick boxes by tap |
| DR-10 | n/a | — |
| DR-11 | green | app copy clean. The terms box says "never for profit" (S4-FirstRun#0/#1), and `banned-words.json` bans `\bprofit\b`; but the box shows the legal documents, which come versioned from the server (05:1637, `legal_documents.body_md` 05:2024), and the check scans only i18n values (07:1158). 07:1160 exempts "legal documents shown in M66" by name; the same documents in M06's box are not i18n values either (design fix: name M06 there, D-22) |
| DR-12 | not drawn | no error drawn |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | green | "Before you start" and "About you" are h1 in the board |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | no icon-only control |
| §9.1 2.5.8 48 dp targets | **RED** | see DR-6 |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both pages on both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W21–W31 (11 frames).

### M07 · Notifications pre-prompt (a sheet since S0-78)

Frames: S6-Detail#5 (iPhone, at the first request); S7-Published#1 (iPhone, at the first publish).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Turn on notifications"; "Not now" outlined |
| DR-2 | green | — |
| DR-3 | n/a | a prompt has no data states |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | bell icon as `inbox` |
| DR-9 | green | "Not now" closes it |
| DR-10 | n/a | sheet over a map screen; the sheet is text |
| DR-11 | green | "Get told when Karim Haddad answers": full name |
| DR-12 | n/a | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | iPhone only; no Android frame |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W32–W37 (6 frames).

### M08 · Driver attestation ("Before you drive")

Frames: S4-Driver#0 (Android, not ticked); S4-Driver#1 (iPhone, both ticked).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Confirm" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: Confirm busy, failure, offline |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: tick-box rows 36 dp and touching; a 48 dp area fits only with asymmetric hit slop (row 1 up into the subtitle text, row 2 down): annotate it. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | no error drawn |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | green | "Before you drive" is an h1 in the board |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W38–W46 (9 frames).

### M09 · Account suspended or closed

Frames: S4-Blocked#3 (Android, suspended); S4-Blocked#4 (iPhone, closed).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Sign out" (outlined), the rows are the other actions |
| DR-2 | green | — |
| DR-3 | n/a | a static page (both variants drawn) |
| DR-4 | n/a | reason is a category |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | **RED** | "Delete my account" uses `account-remove-outline` here and `delete-outline` on M58 (icon map §4: `delete` = `delete-outline`) |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | green | Help & contact row |
| DR-13 | green | category only |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | green | h1 in the board |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | suspended on Android only, closed on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W47–W53 (7 frames).

### M10 · Update required / maintenance

Frames: S4-Blocked#0 (Android, update required); S4-Blocked#1 (Android, maintenance).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Update" / "Try again" |
| DR-2 | green | — |
| DR-3 | n/a | two static variants |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | **RED** | Emergency uses `phone-alert-outline`; M36 uses `alert-octagon-outline` (S0-113b); the icon map says `shield-alert-outline` |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | green | each says what to do (Update, Try again) |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | n/a | no heading drawn |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | Android only; no iPhone frame |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W54–W60 (7 frames).

### M68 · Not found / unavailable

**NOT DRAWN** (not redrawn (S0-82 kept it as 05 describes it); no frame on any locked board). Every DR check and every §9.1 row is "not drawn" for this screen, so item 4 is red for it.

Work list (§7): W61–W67 (7 frames).

### M11 · Home

Frames: S5-Card#0 / #1 (at rest, both); S5-NextRide#0 / #1 (next ride, both); S5-Attention#0 / #1 (waiting things, both); S5-States#0 (Android, How CoUSJ works); S5-States#1 (iPhone, after Got it); S5-States#2 (Android, offline); S5-States#3 (Android, loading); S5-States#4 (iPhone, map failed); S3-Shell#2 (header row).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | **RED** | the main entry is the "Where to?" pill, a question, not a verb; S0-31 and S0-84 chose it (index:1336): decided r2-5, an exception to record; red until the lead records it |
| DR-2 | green | tokens only (iPhone glass chrome excepted) |
| DR-3 | green | default, loading, offline, map failed; "empty" = the card of A (S0-88) |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: bell 48 (Android) / 44 pt with room (iPhone). Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: live/status lines with icon + words; campus pins by shape + glyph + name |
| DR-8 | green | — |
| DR-9 | **RED** | no zoom buttons on the Home map in any frame; pinch is the only zoom (§9.1 2.5.1, "Pinch zoom has +/−", 07:1199). The map is interactive (tapping a campus marker opens M22, 05 M11), so decided r2-12: zoom in and zoom out above the attribution (X11). The card has no drag (S0-84) |
| DR-10 | green | every campus is in "Where to?" (S5-States prose) |
| DR-11 | green | full names; ranges with thin spaces |
| DR-12 | green | map failed: "Map unavailable", the card keeps working |
| DR-13 | green | no member on the map |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | Home has no title; nothing is marked as a header ("How CoUSJ works" is not marked either) |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | live/status lines with icon + words; campus pins by shape + glyph + name |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | How CoUSJ works, offline and loading on Android only; map failed on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W68–W78, W557–W558 (13 frames).

### M12 · My trips

Frames: S8-Trips#0 / #1 (default, both); S8-Trips#2 (Android, empty); S3-Lists#0 / #1; S3-Shell#0 / #1; S3-States#0 (Android, offline); S3-States#2 (Android, failed, nothing loaded); S3-States#3 (iPhone, failed refresh over earlier data); S3-States#4 / #5 (loading, both).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | **RED** | empty state shows two equal outlined buttons (Find a ride, Offer a ride): no single primary. 05 S-EMPTY allows "at most one primary action" (05:385): decided r2-15, Find a ride filled, Offer a ride outlined (X21) |
| DR-2 | green | — |
| DR-3 | green | default, loading, empty, error (both forms), offline all drawn |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: filter chips 32 dp with vertical room; bell 44 pt with room on the iPhone. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: states as icon + word ("Confirmed", "Open", "Cancelled…") |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | no map |
| DR-11 | green | ranges with thin spaces |
| DR-12 | green | failed list: Try again + Get help at the bottom (S3-States#2) |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | section headers "Upcoming"/"Past" are marked; the title "Trips" and the day headers are not |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | states as icon + word ("Confirmed", "Open", "Cancelled…") |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | empty, offline and failed-with-nothing on Android only; failed refresh on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W79–W89, W551–W552 (13 frames).

### M13 · Requests and invites

Frames: S8-Requests#0 / #1 (To answer, both); S8-Requests#2 (Android, Sent and History).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | no filled button; rows open the request |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, empty, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: "Remove my request" / "Withdraw" 45 dp rows with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: late risk: red line with the clock-alert icon and words |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | **RED** | "Pickup 07:44 – 07:48" written with ordinary spaces, not thin spaces (S0-63) (S8-Requests#0, #1) |
| DR-12 | not drawn | no error drawn |
| DR-13 | green | full names in ride context |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | sections marked; title "Requests" not |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | late risk: red line with the clock-alert icon and words |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | Sent and History on Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Georges Abi Nader, Rita Saad and Elie Nassar (S8-Requests#0–#2) are not demo-facing personas (02:2229); 07:1445's generated-driver exception covers search only |

Work list (§7): W90–W105 (16 frames).

### M14 · Chats

Frames: S10-Chats#0 / #1 (default, both); S10-Chats#2 (Android, empty).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | no primary on the list; empty: one outlined "Find a ride" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: unread: bold text + red count with a number |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | no error drawn |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | sections "Active"/"Past" marked; title "Chats" not |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | unread: bold text + red count with a number |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | empty on Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares and Georges Abi Nader (S10-Chats#0/#1) are not demo-facing personas (02:2229) |

Work list (§7): W106–W119 (14 frames).

### M15 · Profile

Frames: S11-Profile#0 / #1 (both).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Edit profile" outlined; rows |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, error, offline; §12.2 also asks the frame without the Verified mark |
| DR-4 | **RED** | G4; also no 40-character name under the avatar |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | **RED** | "Blocked members" uses `account-cancel-outline`; the icon map's `block` is `cancel` since the section 2 review |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | green | Help & contact is in Profile (below the fold in the board source) |
| DR-13 | **RED** | §12.2 asks M15 drawn with and without the mark; only Maya Khoury (with the mark) is drawn |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W120–W134 (15 frames).

### M44 · Edit profile

Frames: S11-Profile#2 (Android); S11-Profile#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Save" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: saving, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: "Change photo" text button with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | dropdowns by tap |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | no error drawn |
| DR-13 | green | own e-mail, fictitious .test domain |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | G10: the Android frame has no visible status bar (S11-Profile#2) |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W135–W145 (11 frames).

### M16 · Offer a ride, step 1: route and time (M18 merged, S0-100)

Frames: S7-Route#0 (Android); S7-Route#1 (iPhone, end not set); S7-Time#0 / #1 (every week, both); S7-Time#2 (Android, promise too early); S7-Time#3 (iPhone, too soon).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | **RED** | the primary is "Next", not a verb; 05 M16 names it **Next** (05:800): decided r2-5, an exception to record; red until the lead records it |
| DR-2 | **RED** | grey helper lines under "Every week" ("Repeats every Monday until you stop it", "Every Monday · holidays are skipped"), which S0-142b removed |
| DR-3 | **RED** | not drawn: offline, the drive-time estimate loading |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: day chips 32 dp with 8 dp gaps; swap 48. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: errors: red outline + icon + text |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | no map on this step |
| DR-11 | green | — |
| DR-12 | green | field errors say how to fix ("07:52 or later") |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | errors: red outline + icon + text |
| §9.1 1.4.10 reflow at 320 dp | **RED** | the day-chip row already scrolls sideways at 360 dp (the 4th chip is cut); §9.1 allows horizontal scroll only for the quick-reply row |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones (the two error frames are different errors) |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W146–W156, W553–W554 (13 frames).

### M17 · Pin picker

Frames: S6-Pin#0 (Android, first time, tip open); S6-Pin#1 (iPhone, fourth time); S6-Pin#2 / #3 (half, both); S7-Route#2 (Android, the driver's start).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Confirm this point" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: pin_off_road / pin_out_of_area errors, location permission denied (S-PERM), offline, loading |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: iPhone handle (24 visual) and "About this point" (44): 48 dp areas fit only with asymmetric hit slop; annotate. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | no zoom buttons at half (S6-Pin#2, #3), so pinch is the only zoom there; tap placement and the lists avoid dragging (S0-92) |
| DR-10 | green | label card + Common spots + Recent |
| DR-11 | **RED** | "Tip: choose a nearby corner…": "tip" is a banned word (07 §8.3; packages/i18n/banned-words.json matches it case-insensitively) |
| DR-12 | not drawn | no error drawn |
| DR-13 | green | the pin hint is shown (first 3 times, then "About this point") |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | first-time tip on Android only; fourth time on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W157–W173 (17 frames).

### M19 · Offer a ride, step 2: seats, car, price (price = X3)

Frames: S7-Seats#0 (Android); S7-Seats#3 (iPhone); S7-Seats#2 (Android, price sheet, X3).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | **RED** | "Next" and, on the price sheet, "Done" are not verbs; 05 M16 names Next for the flow (05:800) and S0-102 names Done (index:1407): decided r2-5, exceptions to record; red until the lead records them |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: no car yet, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: stepper buttons 40 dp with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | price sheet has "Done" |
| DR-10 | n/a | — |
| DR-11 | **RED** | "Price per seat", "Your price (up to $1.65)": "price" is banned outside "fuel price" (X3 copy) |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | the price sheet on Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W174–W187 (14 frames).

### M20 · Offer a ride, step 3: review

Frames: S7-Seats#1 (iPhone); S7-Published#2 (Android, under the M38 sheet).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Publish" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: publishing (busy), publish error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | green | the route preview has the text rows under it |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | the Android frame shows the review only behind the consent sheet |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W188–W199 (12 frames).

### M21 · Published

Frames: S7-Published#0 (Android); S7-Published#1 (iPhone, notifications sheet over it).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Find passengers now"; Add the return trip outlined; Done text |
| DR-2 | green | — |
| DR-3 | n/a | a confirmation page |
| DR-4 | n/a | no member name or pickup place |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | n/a | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | "Your trip is published" not marked as a header |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | the iPhone shows it only under the sheet |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W200–W205 (6 frames).

### M38 · Live-location consent sheet

Frames: S7-Published#2 (Android); S7-Published#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Share my location"; "Not now" outlined |
| DR-2 | green | — |
| DR-3 | n/a | a consent sheet |
| DR-4 | n/a | fixed consent text (it scrolls in its box) |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | "Not now" closes it |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | n/a | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | sheet title not marked |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W206–W210 (5 frames).

### M22 · "Where to?"

Frames: S6-WhereTo#0 / #1 (campus page, both); S6-WhereTo#2 / #3 (form, both); S3-Forms#0–#3 (route card, both directions, both).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Search" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: no campus matches the search, loading, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | **RED** | the day-chip row scrolls sideways at 360 dp already (see M16) |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W211–W225 (15 frames).

### M23 · Search results

Frames: S6-Results#0 / #1 (half, both); S6-Results#2 (Android, peek); S6-Results#3 (iPhone, no driver yet).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Post my request" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: "Might be tight…": amber pill with icon and words |
| DR-8 | green | — |
| DR-9 | **RED** | no zoom buttons in any frame (05 §4.9: MapControls at peek and half) |
| DR-10 | green | the cards are the list |
| DR-11 | green | ranges with thin spaces: the frame text of S6-Results#3 is "07:30 U+2009 – U+2009 08:30" (data/S6-Results.json); the one plain-space range in the source is the board's prose note, not a frame |
| DR-12 | not drawn | — |
| DR-13 | green | Rita Saad without the mark shows nothing in its place |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | "Might be tight…": amber pill with icon and words |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | peek on Android only, empty on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Georges Abi Nader, with the Verified check (S6-Results#0/#1), is not a demo-facing persona (02:2229); Rita Saad without the mark is the "generated driver with no completed drive, whom search shows without the check" that 07:1445 allows |

Work list (§7): W226–W240 (15 frames).

### M24 · Post my request (sheet)

Frames: S6-Post#0 (Android); S6-Post#1 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Post my request" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | no visible Close (G8) |
| DR-10 | green | the sheet states the trip in text |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | no icon-only control in the sheet |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W241–W251 (11 frames).

### M26 · Trip detail

Frames: S3-MapSheet#0–#5 (prospect, peek/half/full, both); S6-Detail#0 (Android, peek, stop areas); S6-Detail#1 (iPhone, zoom 15); S6-Detail#4 (Android, request pending); S8-TripPage#0 (Android, driver, half); S8-TripPage#1 (iPhone, booked passenger, half); S3-Messages#4 / #5 (trip state strip, both); S3-Messages#6 / #7 (snackbar, both); S3-States#1 (iPhone, offline); S7-Route#3 (iPhone, someone searching).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | one primary per viewer: Request a seat / Message the driver / Find passengers |
| DR-2 | **RED** | S3-MapSheet#2/#5: "Report trip" in teal #007A74, the token `teal.ink`, where S0-76 made every link and text button navy (`ext.link`); a wrong role, not an off-token colour. The expand chevron on the S3 frames is not counted: S0-93 keeps the section 3 boards' S0-66 drawing and overrides it (index:1398; D-1) |
| DR-3 | **RED** | not drawn: loading, error (not_found → M68) |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: MapControls 48; handle 80 × 48 (Android), 80 × 24 visual with room (iPhone). Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: state strips with icon + words; "You" pill with the word |
| DR-8 | green | — |
| DR-9 | **RED** | no zoom buttons on S6-Detail#0/#1/#4 and S8-TripPage#0/#1 (they are drawn on S3-MapSheet) |
| DR-10 | green | StopList with times |
| DR-11 | **RED** | "Message Karim" in the bar (S8-TripPage#1, and behind the sheets on S8-TripPage#2 and S8-Changes#2/#3): the given name alone, where APP-CONCEPT asks the full name in every ride context (APP-CONCEPT:44), as S0-34 (index:1339), 07 §8.2 (07:1148) and 05 §4.3 (05:424) do. S0-110 and S0-113 write "Message {{driver}}", which takes the full name (X4; D-4) |
| DR-12 | green | offline strip says what is shown |
| DR-13 | green | other riders' stops are approximate areas without names (S0-95) |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | state strips with icon + words; "You" pill with the word |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | pending (S6-Detail#4), driver (S8-TripPage#0) and offline (S3-States#1) each on one phone only; the booked passenger (S8-TripPage#1) too (r1) |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares (S8-TripPage#0/#1) is not a demo-facing persona (02:2229) |

Work list (§7): W252–W266 (15 frames).

### M27 · Request a seat (sheet)

Frames: S6-Detail#2 (Android); S6-Detail#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Request a seat" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: trip_full, duplicate request, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | no visible Close: S0-95 says "swipe down or back closes it", so on the iPhone the swipe is the only way (05 §4.6 Sheet, 05 §14 2.5.7) |
| DR-10 | green | the pickup is stated in text |
| DR-11 | **RED** | "Expires at 07:10 if Karim doesn't answer." must go: S0-109 rules that "requests and invites show no deadline" (index:1414, part 2). S0-109 carried only section 6's pending strip on M26, and S0-110 settled that one ("Request pending", no time; index:1415); S6-Detail#4 already reads "Request pending". Nothing is left open (D-5) |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W267–W277 (11 frames).

### M28 · Find passengers (driver)

Frames: S7-Find#0 (Android, peek); S7-Find#1 (iPhone, half, Elie selected); S7-Find#2 (Android, after inviting); S7-Find#3 (iPhone, invite anyway?); S7-Find#4 (Android, nobody yet).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | **RED** | empty state primary "Back to my trip" is not a verb; S0-59 (index:1364) and S0-104 (index:1409) chose it as 07 §5.11's action: decided r2-5, an exception to record; red until the lead records it. Elsewhere "Invite {name}" |
| DR-2 | **RED** | the selected row fill #F1F1F8 is not a token |
| DR-3 | **RED** | not drawn: loading, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: selection is a radio in the board (aria-checked) and the bar names the person; late risk: icon + words |
| DR-8 | green | — |
| DR-9 | **RED** | no zoom buttons in any frame |
| DR-10 | green | rows for each request |
| DR-11 | green | full names |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | all text passes (lowest 5.75:1, the red late line on the selected row); the fill #F1F1F8 itself is not a token (DR-2) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | selection is a radio in the board (aria-checked) and the bar names the person; late risk: icon + words |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | each state on one phone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Elie Nassar (S7-Find#1–#3) is not a demo-facing persona (02:2229) |

Work list (§7): W278–W295 (18 frames).

### M29 · Request / invite detail (accept, decline)

Frames: S8-Accept#0 (Android, driver); S8-Accept#1 (iPhone, passenger invited); S8-Accept#2 (Android, would make you late); S8-Accept#3 (iPhone, accept anyway?).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Accept"; Decline outlined |
| DR-2 | **RED** | note fill #F3F3F8 is not a token |
| DR-3 | **RED** | not drawn: loading (M29 reads `get_ride_request`, 05:920; added in r2, decision r2-7), request no longer open, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | no zoom buttons |
| DR-10 | green | the place is stated in text |
| DR-11 | **RED** | "Pickup 07:39 – 07:43" with ordinary spaces (S8-Accept#1) |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | all text passes; the note fill #F3F3F8 is not a token (DR-2) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | driver view on Android only, passenger view on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Nour Saliba (S8-Accept#2/#3) is not a demo-facing persona (02:2229) |

Work list (§7): W296–W312 (17 frames).

### M30 · Edit trip

Frames: S8-Changes#0 (Android, weekly trip).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Save changes" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: seats_below_booked, horizon errors, saving, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: segmented 40 dp with room; stepper 40 with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W313–W324 (12 frames).

### M31 · Cancel (passenger late notice; driver scope)

Frames: S3-Messages#2 / #3 (passenger, late, Core, both); S3-Messages#0 / #1 (same with the X6 fee); S8-Changes#1 (iPhone, driver, weekly scope).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Cancel my seat" / "Cancel trip" (destructive); keep outlined |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: the driver's late reason (05 M31), error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | Keep… closes it |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | the driver's sheet on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares in the trip behind the driver's sheet (S8-Changes#1) is not a demo-facing persona (02:2229) |

Work list (§7): W325–W338 (14 frames).

### M32 · Review the driver's changes (sheet)

Frames: S8-Changes#2 (Android); S8-Changes#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Keep my seat"; Cancel for free outlined red |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: old values struck through and followed by an arrow, not colour alone |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | **RED** | the title "Karim changed Monday's trip" (S8-Changes#2/#3) uses the given name alone in a ride context. S0-111 quotes it (index:1416), but APP-CONCEPT ranks higher and asks the full name in every ride context (APP-CONCEPT:44); 05 §4.3 gives this very sentence with the full name, "Karim Haddad changed Monday's trip" (05:424). S0-111 states no name rule and lists neither APP-CONCEPT nor 07 §8.2 among the docs it changes (index:1416, last column). Decided r2-2: "Karim Haddad changed Monday's trip" (X4; D-4). "Message Karim" in the page behind is M26's bar, counted there |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | old values struck through and followed by an arrow, not colour alone |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares behind the sheet (S8-Changes#2/#3) is not a demo-facing persona (02:2229) |

Work list (§7): W339–W349 (11 frames).

### M33, M34 · Repeating trip; weekly seat

Retired: no pages since S0-111 (Edit and Cancel ask the scope; drawn on M30, M31).

### M35 · Person card

Frames: S1-People (card, no phone chrome); S8-TripPage#2 (iPhone, sheet).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | Report / Block outlined; no primary |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, the member without the mark |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | the sheet has no visible Close (G8) |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | **RED** | §12.2 asks frames with and without the mark (Jad Tannous); only Karim Haddad is drawn |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | the name is not marked as the sheet's header |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | iPhone only in chrome; S1-People draws the card without phone chrome |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares in the trip page behind the card (S8-TripPage#2) is not a demo-facing persona (02:2229) |

Work list (§7): W350–W361 (12 frames).

### M36 · Trip day

Frames: S9-Day#0 (Android, driver, peek); S9-Day#1 (iPhone, driver, half); S9-Day#2 (Android, driver, Emergency); S9-Day#3 (iPhone, booked passenger, live).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Navigate" / "Message Karim" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: the live states §12.2 lists for M36 (start-zone, stale "Last position 3 min ago", "Running late", "Sharing ended (time limit)", "Live location not shared"), offline |
| DR-4 | **RED** | G4; and the plain stop row at half writes the full name "Rami Fares" (S9-Day#1), where DR-4 and the stop list ask the short form ("Maya K.", 07:1482, 07:749) |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: I'm here / Absent 40 dp with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: live: red dot + "On the way · live"; Absent disabled shows its time |
| DR-8 | green | Emergency `alert-octagon-outline` per S0-113b (see M10) |
| DR-9 | **RED** | no zoom buttons in any frame; the passenger's quick-reply row scrolls sideways with no "More" chevron or menu (07 §5.8) |
| DR-10 | green | next stop / stop list in the sheet |
| DR-11 | **RED** | "Message Karim" (S9-Day#3): the given name alone in a ride context (APP-CONCEPT:44; S0-34; 07 §8.2, 07:1148); S0-113's "Message {{driver}}" takes the full name. And the plain stop row at half reads "Rami Fares" (S9-Day#1): S0-113 calls these "plain rows" (index:1419), and the stop list shortens the name ("Maya K.": APP-CONCEPT:44; 07 §5.4, 07:749; 05 P3, 05:401). The next-stop row above them keeps the full name and the check, as S0-113 draws it ("the numbered passenger with the check"). Decided r2-2 and r2-3 (X4, X1) |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | live: red dot + "On the way · live"; Absent disabled shows its time |
| §9.1 1.4.10 reflow at 320 dp | **RED** | quick-reply row without the menu equivalent §9.1 requires for its exception |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | driver at peek and the Emergency frame on Android only; passenger on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares, stop 2 (S9-Day#1), is not a demo-facing persona (02:2229) |

Work list (§7): W362–W384, W555–W556 (25 frames).

### M37 · Navigate chooser

Frames: S9-Navigate#0 (Android, first time); S9-Navigate#1 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | rows; no primary |
| DR-2 | green | — |
| DR-3 | n/a | a chooser |
| DR-4 | n/a | app names only |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | the sheet has no visible Close (G8) |
| DR-10 | n/a | — |
| DR-11 | green | each app labelled with what it receives |
| DR-12 | n/a | — |
| DR-13 | green | "The stop locations go to the app you choose." |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W385–W389 (5 frames).

### M39 · Absent / Driver didn't come (sheets)

Frames: S9-NoShow#0 (Android, driver); S9-NoShow#1 (iPhone, passenger).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Mark absent" / "Report" |
| DR-2 | green | — |
| DR-3 | green | both sheets; the too-early state is the disabled "Absent · 07:46" (S9-Day) |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | Cancel closes it |
| DR-10 | n/a | — |
| DR-11 | **RED** | "Maya can contest within 24 h." (S9-NoShow#0), "Report that Karim didn't come?" and "Karim can contest within 24 h." (S9-NoShow#1) use the given name alone in a ride context. S0-115 quotes them (index:1422), but APP-CONCEPT:44 asks the full name, as 05 M39's own lines do ("Report that Karim Haddad didn't come?", 05:1016). Decided r2-2: full names (X4; D-4) |
| DR-12 | n/a | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | driver sheet on Android only, passenger sheet on the iPhone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W390–W398 (9 frames).

### M40 · Arrival and wrap-up

Frames: S9-Arrival#0 (Android, driver); S9-Arrival#1 (iPhone, passenger).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Rate your passengers" / "Rate Karim" (X4; the name form is under DR-11) |
| DR-2 | green | — |
| DR-3 | green | driver and passenger variants |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: late mark: red text with an icon; on time: teal with a check and words |
| DR-8 | green | — |
| DR-9 | **RED** | the sheet has no visible Close (G8) |
| DR-10 | n/a | — |
| DR-11 | **RED** | "Rate Karim" (S0-131, index:1439) and "Your $1.65 (test) goes to Karim at 09:12" (S0-116, index:1423) on S9-Arrival#1 use the given name alone in a ride context. APP-CONCEPT:44 asks the full name, as 05 M40's own lines do ("goes to Karim Haddad at 09:12", "Rate Karim Haddad", 05:1026). Decided r2-2: full names (X4; D-4) |
| DR-12 | green | "Contest the mark" / "Something's wrong?" |
| DR-13 | green | — |
| DR-14 | **RED** | G5; and "$3.30 (test)" / "$1.65 (test)" with no TEST MODE banner (05 §4.7 asks it on wrap-up when amounts appear) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | late mark: red text with an icon; on time: teal with a check and words |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | each variant on one phone only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W399–W407 (9 frames).

### M41 · Contest (sheet)

Frames: S9-Arrival#2 (Android); S9-Arrival#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Send" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: the 24 h window closed, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | the four reason radios are 44 dp rows stacked with no gap: no room for 48 dp |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | no visible Close (G8) |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | "Why were you late?" not marked |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | **RED** | see DR-6 |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | green | both phones |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W408–W418 (11 frames).

### M42 · Chat thread

Frames: S10-Conversation#0 / #1 (trip day, both); S10-Conversation#2 (Android, evening before, no chips); S10-Conversation#3 (iPhone, chips).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | Send |
| DR-2 | **RED** | the received bubbles and day chips are #F1F1F6, which matches no token (0 hits in tokens.json). My bubble is #DFE0FF = `primaryContainer`, as S0-120 decided (index:1426: "mine on the right in `primaryContainer`"), so it is right, and 07 §5.8's `primary` (07:860) is out of date. One new token is needed, not two (D-6) |
| DR-3 | **RED** | not drawn: read-only state (§12.2 lists it), loading, offline (queued message), the phone-number tip (05 P2) |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: quick-reply chips are 32 dp with 10 dp to the composer (measured on S10-Conversation#0): a 48 dp target fits with 8 dp each side; More / Send 44 with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | the quick-reply row scrolls sideways with no "More" chevron or menu (07 §5.8) |
| DR-10 | n/a | — |
| DR-11 | green | "Hi Karim" is a member's own message, not app copy |
| DR-12 | not drawn | — |
| DR-13 | green | no phone numbers |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | the header (person + trip) is not marked |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | all text passes (15.22:1 and 8.29:1 on #F1F1F6); that fill is not a token (DR-2) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | **RED** | the quick-reply exception needs the menu equivalent, which is not drawn |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | the no-chips state on Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W419–W432 (14 frames).

### M43 · Notifications inbox

Frames: S10-Inbox#0 / #1 (both); S10-Inbox#2 (Android, empty).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | no primary |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: unread = dot + bold title |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | **RED** | "Pickup 07:39 – 07:43 with Karim": ordinary spaces (S0-63) and the given name alone, which no S0 fixed, so S0-34 and 07 §8.2 apply; on Android the line is cut with an ellipsis at 360 dp. "Karim changed Monday's trip" (S10-Inbox#0/#1) needs the full name too: 05 §4.3 lists notification rows and this sentence with the full name (05:424), and APP-CONCEPT:44 ranks above S0-111 (r2-2; X4) |
| DR-12 | not drawn | — |
| DR-13 | green | names only for shared trips |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | unread = dot + bold title |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | empty on Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | **RED** | Rami Fares (S10-Inbox#0/#1) is not a demo-facing persona (02:2229) |

Work list (§7): W433–W446 (14 frames).

### M58 · Privacy centre

Frames: S11-Privacy#0 (Android); S11-Privacy#1 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | rows |
| DR-2 | green | — |
| DR-3 | n/a | a menu page |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | n/a | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | G10: Android frame without status bar |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W447–W451 (5 frames).

### M59 · Consents

Frames: S11-Privacy#4 (Android).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | rows |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: loading, withdrawing a consent, error |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets green. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | Android only, without status bar |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W452–W463 (12 frames).

### M60 · Download my data

**NOT DRAWN** (only its row on M58; no frame). Every DR check and every §9.1 row is "not drawn" for this screen, so item 4 is red for it.

Work list (§7): W464–W476 (13 frames).

### M61 · Delete my account

Frames: S11-Privacy#2 (Android); S11-Privacy#3 (iPhone).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Delete my account" (disabled while blockers remain) |
| DR-2 | green | — |
| DR-3 | **RED** | to be redrawn before B43 (S0-143: deletion can always be started); reauth and error not drawn |
| DR-4 | n/a | — |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | **RED** | targets: "Cancel" 43 × 20 with room. Label part RED: DR-6 asks "icon-only buttons have a label in the annotation" (07:1484); the names exist only as aria-labels in the board source (G6) and a11y-annotations.md is proposed, not accepted (X18) |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | — |
| DR-10 | n/a | — |
| DR-11 | green | — |
| DR-12 | green | blockers listed with their action |
| DR-13 | green | own e-mail, .test domain |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | green | every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | G10: Android frame without status bar |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W477–W489 (13 frames).

### M62 · Report (two sheets over the chat)

Frames: S11-Safety#0 (Android, sheet 1 over the chat; #1 is its sheet layer); S11-Safety#2 (Android, sheet 2; #3 is its sheet layer).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Send report" |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: sending, error, offline |
| DR-4 | **RED** | G4; and no 200-character details |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | **RED** | neither sheet has a visible Close (G8) |
| DR-10 | n/a | — |
| DR-11 | **RED** | "Also block Karim" and "A moderator reviews every report. Karim isn't told who reported." (S11-Safety#2/#3) use the given name alone in a ride context (the report sheets open over the chat). S0-127 quotes them (index:1435) and 05 M62 writes "Also block <first name>" (05:1171), but APP-CONCEPT:44 ranks higher and asks the full name. Decided r2-2: "Also block Karim Haddad", "Karim Haddad isn't told who reported." (X4; D-4; design fix for 05:1171) |
| DR-12 | not drawn | — |
| DR-13 | green | the reporter is never revealed |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W490–W502 (13 frames).

### M62b · My reports

**NOT DRAWN** (only its row on Profile; no frame). Every DR check and every §9.1 row is "not drawn" for this screen, so item 4 is red for it.

Work list (§7): W503–W519 (17 frames).

### M63 · Block (sheet)

Frames: S11-Safety#6 (Android; #7 is its sheet layer).

| Check | Status | Evidence |
|---|---|---|
| DR-1 | green | "Block" (destructive) |
| DR-2 | green | — |
| DR-3 | **RED** | not drawn: error, offline |
| DR-4 | **RED** | G4: no long-content frame (40-character name, 2-line place label, 200-character note) is drawn for this screen |
| DR-5 | **RED** | G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | green | — |
| DR-7 | green | same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | green | — |
| DR-9 | green | Cancel closes it |
| DR-10 | n/a | — |
| DR-11 | green | full name |
| DR-12 | not drawn | — |
| DR-13 | green | — |
| DR-14 | **RED** | G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | **RED** | G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | — |
| §9.1 2.5.8 48 dp targets | green | every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | green | every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | **RED** | G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | green | every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | not drawn | G1 |
| §9.1 1.4.4 text at 200 % | not drawn | G2 |
| item 4: both sizes in each platform's chrome | **RED** | Android only |
| item 4, F2 data: demo-facing personas only (07 §12.3) | green | only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): W520–W531 (12 frames).

### M63b · Blocked members

**NOT DRAWN** (only its row on Profile; no frame). Every DR check and every §9.1 row is "not drawn" for this screen, so item 4 is red for it.

Work list (§7): W532–W548 (17 frames).

### M64 · Settings (F1 required)

Frames: S11-Settings#0 (Android); S11-Settings#1 (iPhone).

**Item 4 at F1** (07:1441, "real English copy, real structure, real states listed"): green, met: real copy and structure are drawn (above F1); it fetches nothing (the rows show the phone's own state, 05 M64), so it has no data states to list.

F1 screen at UD-READY (07:1405; item 4's "every Core mobile screen at F2", 07:1499, gives way to §12.2's per-screen fidelity, decision r2-6): the DR rows, the §9.1 rows and UI-1 are F2 checks (DR-1…DR-14 are D7's done-when, 07:1351; UI-1 is for "every F2 screen", 07:1365; accessibility annotations are F2 content, 07:1442). So every row below is n/a; its evidence says how the frames are drawn, for the build.

| Check | Status | Evidence |
|---|---|---|
| DR-1 | n/a | as drawn: green, rows |
| DR-2 | n/a | as drawn: green |
| DR-3 | n/a | F1, not scored |
| DR-4 | n/a | F1, not scored |
| DR-5 | n/a | as drawn: RED, G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | n/a | as drawn: green |
| DR-7 | n/a | as drawn: green, same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | n/a | as drawn: green |
| DR-9 | n/a | as drawn: green |
| DR-10 | n/a | F1, not scored |
| DR-11 | n/a | as drawn: green |
| DR-12 | n/a | F1, not scored |
| DR-13 | n/a | as drawn: green |
| DR-14 | n/a | as drawn: RED, G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | n/a | as drawn: RED, G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | as drawn: green, every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | n/a | as drawn: green, every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | n/a | as drawn: green, every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | n/a | as drawn: RED, G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | n/a | as drawn: green, every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | n/a | as drawn: not drawn, G1 |
| §9.1 1.4.4 text at 200 % | n/a | as drawn: not drawn, G2 |
| item 4: both sizes in each platform's chrome | n/a | as drawn: RED, G10: Android frame without status bar |
| item 4, F2 data: demo-facing personas only (07 §12.3) | n/a | as drawn: green, only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): no new frame.

### M66 · Legal document viewer (F1 required)

Frames: S11-Settings#4 (Android, privacy notice).

**Item 4 at F1** (07:1441, "real English copy, real structure, real states listed"): **RED**, real copy and structure are drawn, but no states are listed: it reads `get_legal_document` (05 M66), so loading, failed and offline must be listed beside the frame (F1: "real states listed", 07:1441; work list X17).

F1 screen at UD-READY (07:1405; item 4's "every Core mobile screen at F2", 07:1499, gives way to §12.2's per-screen fidelity, decision r2-6): the DR rows, the §9.1 rows and UI-1 are F2 checks (DR-1…DR-14 are D7's done-when, 07:1351; UI-1 is for "every F2 screen", 07:1365; accessibility annotations are F2 content, 07:1442). So every row below is n/a; its evidence says how the frames are drawn, for the build.

| Check | Status | Evidence |
|---|---|---|
| DR-1 | n/a | F1, not scored |
| DR-2 | n/a | as drawn: green |
| DR-3 | n/a | F1, not scored |
| DR-4 | n/a | F1, not scored |
| DR-5 | n/a | as drawn: RED, G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | n/a | as drawn: green |
| DR-7 | n/a | as drawn: green, same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | n/a | as drawn: green |
| DR-9 | n/a | as drawn: green |
| DR-10 | n/a | F1, not scored |
| DR-11 | n/a | as drawn: green |
| DR-12 | n/a | F1, not scored |
| DR-13 | n/a | as drawn: green |
| DR-14 | n/a | as drawn: RED, G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | n/a | as drawn: RED, section headings are h3 in the board; the title is not marked and no h1/h2 sits above the h3s |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | as drawn: green, every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | n/a | as drawn: green, every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | n/a | as drawn: green, every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | n/a | as drawn: RED, G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | n/a | as drawn: green, every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | n/a | as drawn: not drawn, G1 |
| §9.1 1.4.4 text at 200 % | n/a | as drawn: not drawn, G2 |
| item 4: both sizes in each platform's chrome | n/a | as drawn: RED, Android only, without status bar |
| item 4, F2 data: demo-facing personas only (07 §12.3) | n/a | as drawn: green, only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): no new frame.

### M66b · About / Credits

**NOT DRAWN** (no frame on a locked board; F1 is required at UD-READY (07:1405), so item 4 needs one F1 frame of it). Item 4 is red for it until one F1 frame exists; the DR rows, the §9.1 rows and UI-1 do not apply at F1 (07:1351, 07:1365, 07:1442).

Work list (§7): W550 (1 frame).

### M67 · Help and contact (F1 required)

Frames: S11-Settings#2 (Android); S11-Settings#3 (iPhone).

**Item 4 at F1** (07:1441, "real English copy, real structure, real states listed"): green, met: real copy and structure are drawn (above F1); the questions are static and bundled and Contact support is a mailto (05 M67), so it has no data states to list.

F1 screen at UD-READY (07:1405; item 4's "every Core mobile screen at F2", 07:1499, gives way to §12.2's per-screen fidelity, decision r2-6): the DR rows, the §9.1 rows and UI-1 are F2 checks (DR-1…DR-14 are D7's done-when, 07:1351; UI-1 is for "every F2 screen", 07:1365; accessibility annotations are F2 content, 07:1442). So every row below is n/a; its evidence says how the frames are drawn, for the build.

| Check | Status | Evidence |
|---|---|---|
| DR-1 | n/a | as drawn: green, "Contact support" |
| DR-2 | n/a | as drawn: green |
| DR-3 | n/a | F1, not scored |
| DR-4 | n/a | F1, not scored |
| DR-5 | n/a | as drawn: RED, G1, G2: no 320 dp frame and no 200 % text frame exists on any locked board |
| DR-6 | n/a | as drawn: green, "Report a problem with the app" 32 dp text button with room |
| DR-7 | n/a | as drawn: green, same as the §9.1 1.4.1 row: every status drawn carries an icon or a word as well as colour |
| DR-8 | n/a | as drawn: green |
| DR-9 | n/a | as drawn: green, questions expand by tap |
| DR-10 | n/a | F1, not scored |
| DR-11 | n/a | as drawn: green |
| DR-12 | n/a | as drawn: green |
| DR-13 | n/a | as drawn: green |
| DR-14 | n/a | as drawn: RED, G5: no frame shows the EnvRibbon ("STAGING · fictitious data"); green once the ribbon frame for this screen's top layout exists (§7.1, the DR-14 rows) |
| §9.1 1.3.1 headers | n/a | as drawn: RED, G7: the screen title is not marked as a header in the board and no header annotation exists |
| §9.1 1.1.1/4.1.2 labels for icon-only buttons | n/a | as drawn: green, every icon-only control in its frames carries an aria-label in the board source (controls.txt); no visible annotation layer (G6) |
| §9.1 2.5.8 48 dp targets | n/a | as drawn: green, every marked control is ≥ 48 dp or has room for a 48 dp hit area without touching a neighbour (targets.json; G12 for the iPhone's 44 pt glass buttons) |
| §9.1 1.4.3/1.4.11 contrast (token pairs) | n/a | as drawn: green, every measured text pair ≥ 4.5:1 (≥ 3:1 large) or a disabled control (exempt); the fills are §3.2.5 token pairs (G13) |
| §9.1 2.4.3 focus order | n/a | as drawn: RED, G6: no focus-order annotation on any board; a proposed order is in a11y-annotations.md |
| §9.1 1.4.1 no colour-only status | n/a | as drawn: green, every status drawn carries an icon or a word as well as colour |
| §9.1 1.4.10 reflow at 320 dp | n/a | as drawn: not drawn, G1 |
| §9.1 1.4.4 text at 200 % | n/a | as drawn: not drawn, G2 |
| item 4: both sizes in each platform's chrome | n/a | as drawn: RED, G10: Android frame without status bar |
| item 4, F2 data: demo-facing personas only (07 §12.3) | n/a | as drawn: green, only demo-facing personas of 02 §14.3 in its frames (name scan of every frame text, r1) |

Work list (§7): no new frame.


## 5. Every §9.1 row: can a mock-up show it, and is it green?

| §9.1 row | Mock-up checkable? | Status on the locked boards | Evidence |
|---|---|---|---|
| 1.1.1 Non-text content | yes (names in the annotation) | green for names, **RED** for "the annotations exist" | aria-labels on every icon-only button in the board source (controls.txt); no accepted annotation (G6); decorative map and avatars: the board marks the map image `alt=""` and avatars `aria-hidden` |
| 1.3.1 Info and relationships | yes | **RED** | G7 |
| 1.3.4 Orientation | yes ("one landscape screenshot per core screen at UD-READY", 07:1189) | **RED** (not drawn) | G3; §7, one Android landscape frame per F2 screen |
| 1.4.1 Use of colour | yes | green | §4 "Col" rows; pins by shape + glyph (S2-Map, S6-Detail) |
| 1.4.3 / 1.4.11 Contrast | yes | green | G13 |
| 1.4.4 Resize text | yes (200 % screenshots) | not drawn | G2; §7: one 200 % frame per F2 screen on each phone (r2-1) |
| 1.4.10 Reflow | yes (320 dp screenshots) | not drawn; **RED** risks already visible at 360 dp | G1, G9; §7: one 320 dp frame per F2 screen on each phone (r2-1); the day chips wrap (X14, r2-13) |
| 2.1.1 Keyboard | no (manual pass on the phone) | — | S0-92 removed the pin picker's nudge buttons, which 05 §14's 2.1.1 row relied on; decided r2-11: the pin is one focus stop with four accessibility actions (Move north, south, east, west), besides Use my location, Common spots and Recent; the keyboard pass on the phone (07 §9.3) confirms it (D-12; design fix for 05:1736 and 05:1746) |
| 2.2.1 Timing adjustable | no | — | S0-109 removed the visible deadlines; the business rule is the stated exception |
| 2.3.1 Three flashes | no (motion) | — | nothing on the boards flashes |
| 2.4.3 Focus order | yes (the order, in the annotation) | **RED** (order not annotated) | G6 |
| 2.4.7 Focus visible, 2.4.11 Focus not obscured | no: both are checked by a "keyboard pass" (07:1197–1198); the 2 dp focus ring is a component state (item 3) | — | — |
| 2.5.1 Pointer gestures | yes | **RED** | G15 (zoom buttons missing), G9 |
| 2.5.2 Pointer cancellation | no (code) | — | — |
| 2.5.3 Label in name | yes | green for Core | every Core aria-label that has visible text starts with it or with its caption word (the RouteCard rows: "From …" / "To …"); outside Core, X5's "Call Police, 112" does not start with the visible "Police 112" |
| 2.5.7 Dragging movements | yes | **RED** | G8 (swipe-only sheets on the iPhone); APP-CONCEPT:100 makes WCAG 2.2 AA a concept-level rule; decided r2-8: a visible Close on each task sheet (X12) |
| 2.5.8 Target size | yes | **RED** on M06, M41; green elsewhere | targets.json; §4 "48" rows |
| 3.2.3 / 3.2.4 Consistent navigation and identification | yes (DR-8) | **RED** on M09, M10, M15 | icon mismatches against 07 §4 |
| 3.2.6 Consistent help | yes (DR-12) | **RED** | Help in Profile is consistent; but the error screens differ: "Help" right under Try again on M01 (S4-Blocked#2) and "Get help" at the bottom on M12 (S3-States#2), where 05 S-ERR asks the same place on every error; decided r2-10: "Get help" at the bottom on M01 too (X20) |
| 3.3.1–3.3.3 Errors | yes where drawn | green where drawn (M16, M02, M12); most errors not drawn | DR-3 |
| 3.3.4 Error prevention | yes (flow) | green | review before Publish (M20), cancel sheets (M31), delete checklist (M61) |
| 3.3.7 Redundant entry | yes (flow) | green, one question | recent campuses (M22), recent and common pins (M17), "Add the return trip" (M21); M61 asks the member to type their e-mail again (§6, D-13) |
| 3.3.8 Accessible authentication | yes (M02) | green for sign-in | SSO in the system browser; see M61 above |
| 4.1.2 Name, role, value | yes (roles and states in the annotation) | green, one gap | roles and aria-checked present for tick boxes, radios, switches, the stepper; the "Instant booking" switch (S7-Seats, X7) has no checked state in the board (the annotation gives it) |
| 4.1.3 Status messages | yes (live regions in the annotation) | **RED** | only the snackbar ("read politely") and loading ("Loading Trips" once) are annotated on the boards (G6) |

## 6. Conflicts, decisions, method

### 6.1 Where the canvas and the design docs disagree

| # | Canvas | Docs | Should win |
|---|---|---|---|
| D-1 | S3-MapSheet, S3-Messages and S3-States#1 draw the 48 dp expand chevron in the handle row | S0-93: no chevron, the handle is the button; "the section 3 boards (S3-MapSheet, S3-Messages, S3-States) keep their S0-66 drawing, which this entry overrides; later boards draw no chevron" (index:1398; 05:22, 07:24) | **S0-93**, and **no board fix**: the chevron is kept on purpose as section 3's record; M26's current frames (S6-Detail, S8-TripPage) draw none (r1: no longer counted against M26) |
| D-2 | S3-MapSheet#2/#5 "Report trip" in teal #007A74 (`teal.ink`) | S0-76 (tokens v1.10): every link and text button navy (`ext.link`); S0-76 kept teal links only on S2-Welcome and S2-Buttons as history (index:1381) | **S0-76** (X8) |
| D-3 | S7-Route, S7-Time: grey line under "Every week" | S0-142b: no grey line under the switch (M16, M22) | **S0-142b** (X7) |
| D-4 | App copy with the given name alone: "Message Karim" (M26, M36), "Pickup … with Karim" (M43), and the strings later S0s quoted: "Karim changed Monday's trip" (S0-111, index:1416; M32, M43), "Maya can contest within 24 h." / "Report that Karim didn't come?" / "Karim can contest within 24 h." (S0-115, index:1422; M39), "goes to Karim" (S0-116, index:1423; M40), "Also block Karim" / "Karim isn't told who reported." (S0-127, index:1435; M62; 05 M62 also writes "Also block <first name>", 05:1171), "Rate Karim" (S0-131, index:1439; M40). Also the plain stop row "Rami Fares" written in full on S9-Day#1 (M36) | APP-CONCEPT: "Full name … only inside ride contexts: search results, requests and invites, the trip page, chat. Map chips and the stop list shorten the name to "Maya K."" (APP-CONCEPT:44); S0-34 (index:1339); 07 §8.2 ("Never: the given name alone", 07:1148); 05 §4.3 (notification rows and "Karim Haddad changed Monday's trip", 05:424); 07 §5.4 and 05 P3 for the stop list's short form (07:749, 05:401) | **APP-CONCEPT (r2-2, replacing r1's split):** APP-CONCEPT ranks above every design doc and S0, and none of the five S0 entries states a name rule or lists APP-CONCEPT among the docs it changes (their last column). So every one of these strings takes the full name, and the stop row takes the short form (X4). Design fixes for the 05 and 07 lines that quote them (`design-fixes.md`, r2-2); 07:1148 and 05:424 stay as they are. S0-122b's push title (the sender's first name, index:1429) is not a Core screen and is not scored here (D-26) |
| D-5 | S6-Detail#2/#3 (M27): "Expires at 07:10 if Karim doesn't answer." | S0-109: "requests and invites show no deadline" (index:1414, part 2); it carried only the M26 pending strip, and S0-110 settled that one ("Request pending", no time; index:1415) | **S0-109**: remove the line (X5); nothing is left for the student to confirm |
| D-6 | S10-Conversation (S0-120, locked by S0-123): my bubble #DFE0FF, theirs #F1F1F6 | 07 §5.8: mine `primary`/`onPrimary`, theirs `surfaceVariant` (07:860) | **S0-120** (index:1426: "mine on the right in `primaryContainer`"): #DFE0FF **is** `primaryContainer` (tokens.json), so only **one** token is needed, for #F1F1F6 (0 hits in tokens.json); 07:860 is amended to `primaryContainer` for mine and the new token `ext.chatBubbleTheirs` for theirs (r2-18) |
| D-7 | Emergency icon: `alert-octagon-outline` on M36 (S0-113b), `phone-alert-outline` on M10 and the Settings row | 07 §4 icon map: `emergency` = `shield-alert-outline` (07:619) | **S0-113b** (index:1420) for the map button; M10 and 07 §4 follow it. Also stale (r1): 07 §5.1's `emergency` button "label always visible … never icon-only" (07:671) and 05 §3.3's "with a text label, not an icon only" (05:371), which S0-113 replaced by "the red icon only", read aloud as "Emergency" (index:1419) |
| D-8 | S11-Profile "Blocked members": `account-cancel-outline` | 07 §4: `block` = `cancel` (since the section 2 review) | **07 §4** |
| D-9 | S4-Blocked (M09) "Delete my account": `account-remove-outline` | 07 §4: `delete` = `delete-outline` (as on M58) | **07 §4** |
| D-10 | "Tip: choose a nearby corner…" (S6-Pin, S7-Route); 05 P2 also writes "Tip: keep the conversation in CoUSJ…" | 07 §8.3 and `banned-words.json` ban `\btips?\b`, case-insensitive | **07 §8.3**: drop "Tip:" on the boards (S0-92's tip text has none, index:1397) and reword 05's own strings (design fix for 05:400 and 05:786) (X6, r2-17) |
| D-11 | S7-Seats (X3): "Price per seat", "Your price (up to $1.65)"; S12-Price "Official price" | 07 §8.3 bans "price" except "fuel/electricity price" (07:1158); §8.2 says "cost share", "your share" (07:1152) | **07 §8.3.** S0-102 names "Price per seat" and "Your price" (index:1407), but it states no vocabulary rule and does not list 07 §8.3 among the docs it changes (last column: "05 M19, M20; 07 §12.2; …"), so the CI rule stands. Words from §8.2: "Cost share per seat", "Share per seat (up to $1.65)" (X6, r2-17; design fix for 05:816 and 05:818). S12-Price is X3, outside this draft |
| D-12 | S6-Pin (S0-92): no nudge buttons | 05 §14 2.1.1 and 2.5.7 rows: "the pin picker works with nudge buttons" | **S0-92** for the drawing; **decided r2-11** for 2.1.1 (APP-CONCEPT:100 keeps WCAG 2.2 AA): the pin is one focus stop with four accessibility actions, "Move north", "Move south", "Move east", "Move west", one step each, which TalkBack, VoiceOver and Switch Access offer; no visible buttons, so S0-92's drawing stands. Design fix for 05:1736 and 05:1746 |
| D-13 | S11-Privacy (S0-126): type the USJ e-mail to confirm deletion | 05 §14 3.3.8 row: "no 'type DELETE' confirmation" | **S0-126** (later; also kept by S0-143, 05 M61); paste and autofill must work, and 05 §14 is amended |
| D-14 | Sheets dismissed by swipe or back only (S0-95 for M27; most task sheets drawn without Close) | 05 §4.6 `Sheet` and §14 2.5.7: a visible Close; APP-CONCEPT: "WCAG 2.2 AA on the core screens" (APP-CONCEPT:100) | **APP-CONCEPT** (a higher source than S0-95): a single-pointer way out is required. **Decided r2-8:** a visible Close button, the form 05 §4.6 (05:498) and 05 §14 2.5.7 (05:1746) already name (X12; design fix for 05:901) |
| D-15 | QuickReplies row without "More" chevron or menu (S10-Conversation, S9-Day) | 07 §5.8: visible "More" chevron and the full set in a menu (07:863) | **07 §5.8** (X13) |
| D-16 | S6–S9 map boards without MapControls | S0-66 / 05 §4.9: the four buttons at peek and half | **S0-66** (no later decision removed them) (X11). Home too, decided r2-12: its map is interactive and §9.1 2.5.1 asks "Pinch zoom has +/−" (07:1199); design fix for 05:712 |
| D-17 | S9-Arrival (M40): "(test)" amounts without the TEST MODE strip | 05 §4.7: TEST MODE on wrap-up when amounts appear (05:516) | **05 §4.7** (X16) |
| D-18 | Bell in the header of Chats, Profile and Requests (S10-Chats, S11-Profile, S8-Requests) | 05 §3.3: "bell in the Home and Trips headers" (05:278) and the tab table (05:362–363) | **05 §3.3, decided r2-14:** no S0 moved the bell, and the docs rank above the boards; remove it from Chats, Profile and Requests (X19) |
| D-19 | Board aria-label "Back" on every back button | 05 §3.3: back named by the destination's title; 07 §5.12 names it "Back"; both record it as open, "to settle with `AppTopBar` in design step D4" | **"Back", decided r2-9:** 07 §5.12 and every board use it, and on iOS 26 the back button shows no previous title (S0-62), so no visible label competes with the name; one name everywhere is also 3.2.4's consistent identification. Design fix for 05:372, 07:928 and 07:939. **The handle's names are no longer open (r1):** S0-93 rules that the handle is "announced 'Show more' / 'Show less' with the new height" (index:1398; 07:890), later than 05 §4.9's "Expand details" / "Collapse details" (05:546, overridden by the S0-93 note at 05:22), so the boards' "Show more" / "Show less" are right |
| D-20 | M01 "can't reach": "Help" under Try again (S0-82) | 05 S-ERR / 3.2.6: "Help always at the bottom, same place on every error" (M12 draws "Get help" there, S0-70) | **Decided r2-10:** "Get help" at the bottom, as 05 S-ERR (05:386, "always at the bottom, same place on every error"), S0-70 and 07 §9.1 3.2.6 (07:1205, "Get help") write it and M12 draws it (X20; design fix for 05:606, 05:611 and 07:1370) |
| D-21 | People who are not demo-facing personas on 11 Core screens (G16) | 02 §14.3 (02:2229) and 07 §12.3 (07:1445) | **02 §14.3 / 07 §12.3** (X1) |
| D-22 | M06's terms box: "never for profit" | 07 §8.3 bans `\bprofit\b` in i18n values (07:1158) and exempts "legal documents shown in M66" by name (07:1160) | no board fix: the box shows server legal documents (05:1637, 05:2024), which are not i18n values; design fix: 07:1160 names M06's box too |
| D-23 | (no board shows a spoken stop row) | Three orders for one stop row: 07 §5.4 "Stop 2, about 07:41, pickup, Maya K., waiting" (07:750), 05 §4.9 "Stop 2, Maya K., near Jdeideh, about 07:44" (05:534), 05 §13.2's key "Stop {{index}}: {{label}}, about {{time}}" (05:1643) | **Decided r2-3:** the row's visual order, because "Order follows the visual order" (07:1197) and "The visible label starts the accessible name" (2.5.3, 07:1201): number, short name, stop kind, place, time, status; no "Verified" (07:749; OQ-ST-20, index:896). Design fix for 07:750, 05:534 and 05:1643; a11y-annotations.md P11 |
| D-24 | M02-D, M64, M66, M66b, M67 drawn (or due) at F1 | Item 4: "every Core mobile screen at F2" (07:1499); §12.2: these five at F1 (07:1365, 07:1372, 07:1405) | **§12.2, decided r2-6:** the per-screen table is the specific rule, M02-D is "not an app screen", and the later S0-145 builds M66b as an F1 stub (index:1453). Design fix for 07:1499 |
| D-25 | S8-Trips#2 (M12 empty): Find a ride and Offer a ride, both outlined | 05 S-EMPTY: "at most one primary action" (05:385); DR-1 "One primary action" (07:1479) | **05 S-EMPTY, decided r2-15:** Find a ride filled, Offer a ride outlined (X21) |
| D-26 | S10-Push (not a Core screen): a message push titled with the sender's first name (S0-122b, index:1429) | APP-CONCEPT: pushes with "generic lock-screen text" (APP-CONCEPT:97) | Not scored here (no Core screen). Noted for the lead: S0-122b calls itself "the one exception to APP-CONCEPT §2's generic lock-screen rule", but APP-CONCEPT ranks above it |

### 6.2 Decisions (the lead records each as an S0 entry; the student can overturn each)

The student's standing instruction is to take the recommended option for every open choice. Each decision below is the option the sources support best, or the simplest one that meets them, with its reason.

**Taken in r1** (r1-3 and r1-7 are replaced in r2; the other six stand, decision r2-4):

- **r1-1 F1 screens are scored at F1.** M02-D, M64, M66, M66b, M67 are F1 at UD-READY (07:1372, 07:1405); DR, UI-1 and the annotation rows are F2 checks (07:1351, 07:1365, 07:1442). Their item-4 test is 07:1441's F1 line.
- **r1-2 States on both phones.** Not a choice: item 4 (07:1499) and D7 (07:1351) ask each state at 360 × 800 and 393 × 852. Accepting one phone per state would need an S0 that amends D7.
- ~~**r1-3 320 dp and 200 % on Android only, the long content inside the 320 dp frame.**~~ Replaced by r2-1: D7 (07:1351) asks every state on both phones, and §9.1 1.4.4 names iOS Dynamic Type too (07:1192).
- **r1-4 Landscape: one Android frame per core screen** (07:1189, 07:1223).
- **r1-5 EnvRibbon once per top-of-screen layout, on both phones** (5 layouts, 10 frames): DR-14 asks it only "in frames of demo builds" (07:1492), and the ribbon is the same 24 dp bar everywhere (07:875).
- **r1-6 `a11y-annotations.md` can be "the annotations" of item 9** (07:1504 names no medium), once accepted and extended to the new frames; an S0 records that D12's "annotated frames" (07:1356) may be this companion document (§7.3).
- ~~**r1-7 Given-name strings:** a string that a later S0 quotes stands.~~ Replaced by r2-2: APP-CONCEPT:44 ranks above every S0.
- **r1-8 The generated driver:** Rita Saad without the mark, in search only (S6-Results), is 07:1445's allowed generated driver; every other non-persona name is replaced (X1).

**Taken in r2:**

- **r2-1 Every D7 state on both phones, including long text, 200 % text and 320 dp** (replaces r1-3). D7 lists "long text, 200 % text, 320 dp" among its states and draws each one "at 360 × 800 in Android chrome and 393 × 852 in iOS chrome" (07:1351); §9.1 1.4.4 names "iOS Dynamic Type" beside Android sp (07:1192). The 320 dp state sets the width, so it is drawn 320 wide in each platform's chrome at the phone's own height. Long text is its own frame on the screens where DR-4 applies (07:1482). Adds 47 iPhone 320 frames, 47 iPhone 200 % frames and 62 long-text frames (§7).
- **r2-2 The full name in every ride context, including the strings later S0 entries quoted** (replaces r1-7). APP-CONCEPT:44 ranks above S0-111, S0-115, S0-116, S0-127 and S0-131, none of which states a name rule; 05:424 and 07:1148 already agree. The S0 entry the lead writes amends those five. The stop list and map chips keep the short form (D-4; X4; design fixes r2-2).
- **r2-3 One spoken form for stop rows:** the short name only, no "Verified", in the row's visual order: number, short name, stop kind, place, time, status ("Stop 2, Maya K., pickup, near Jdeideh, about 07:44, waiting"), one whole sentence per variant (05:1642). Sources: APP-CONCEPT:44; 07:749; OQ-ST-20 (index:896); 05:401; 07:1215; visual order 07:1197; 2.5.3 07:1201. M36's next-stop row is not a stop-list row: S0-113 draws it as "the numbered passenger with the check" (index:1419), so it reads like a person row (D-23; a11y-annotations.md P11).
- **r2-4 The r1 decisions r1-1, r1-2, r1-4, r1-5, r1-6 and r1-8 stand** as written above.
- **r2-5 Exceptions to record (no board change):** DR-1 "Where to?" on M11 (S0-31, S0-84), "Next" on M16 and M19 (05 M16 names it, 05:800), "Done" on M19's price sheet (S0-102, index:1407), "Back to my trip" on M28's empty state (S0-59, S0-104, 07 §5.11); DR-12 the refused line on M02 (S0-74, S0-76; 08 §5.4 step 6 forbids a reason, and the button right under it is the next step). An S0 or 05 chose each word on a locked board, so recording the exception is simpler than reopening the board. The cells stay red until the lead records them.
- **r2-6 Item 4 at each screen's §12.2 fidelity** (D-24): §12.2's per-screen table (07:1365, 07:1372, 07:1405) wins over item 4's general "every Core mobile screen at F2" (07:1499); S0-145 builds M66b as an F1 stub (index:1453). Design fix for 07:1499.
- **r2-7 Loading is a DR-3 state of M06 and M29,** because both read the server (05:665 `get_legal_document`; 05:920 `get_ride_request`) and 05 S-LOAD applies to a "First fetch with nothing cached" (05:384). Adds 4 frames.
- **r2-8 A visible Close button on every task sheet** (D-14; X12): 05 §4.6 `Sheet` (05:498) and 05 §14 2.5.7 (05:1746) name it; tap-outside is named nowhere and a screen reader cannot find it.
- **r2-9 The back button's accessible name is "Back"** (D-19): 07 §5.12 and every board use it; iOS 26 shows no previous title (S0-62); one name everywhere suits 3.2.4. Design fix for 05:372, 07:928, 07:939.
- **r2-10 "Get help" at the bottom of every error, M01 included** (D-20; X20): 05 S-ERR (05:386), S0-70 and 07 §9.1 3.2.6 (07:1205). Design fix for 05:606, 05:611, 07:1370.
- **r2-11 Keyboard and Switch Access on the pin picker** (D-12): the pin is one focus stop with four accessibility actions, "Move north", "Move south", "Move east", "Move west", one step each; no visible buttons, so S0-92's drawing stands, and APP-CONCEPT:100's WCAG 2.2 AA is met. The keyboard pass of 07 §9.3 checks it on the phone. Design fix for 05:1736 and 05:1746.
- **r2-12 Home's map gets zoom in and zoom out** above the attribution (X11): the map is interactive (05 M11: tapping a campus marker opens M22) and §9.1 2.5.1 asks "Pinch zoom has +/−" (07:1199). Design fix for 05:712.
- **r2-13 The day chips wrap onto a second line** at narrow widths (X14): §9.1 1.4.10 forbids sideways scroll there (07:1193), and wrapping adds no new control.
- **r2-14 The bell only on Home and Trips** (D-18; X19): 05 §3.3 (05:278, 05:362–363); no S0 moved it, and the docs rank above the boards.
- **r2-15 M12's empty state has one primary:** Find a ride filled, Offer a ride outlined (D-25; X21): 05 S-EMPTY "at most one primary action" (05:385).
- **r2-16 `a11y-annotations.md` is accepted with its [P] names** (X18), as the annotation r1-6 allows; the copy pass (D11) may reword a name through the normal amendment.
- **r2-17 Banned words reworded** (D-10, D-11; X6): drop "Tip:" (S0-92's tip text has none); "Price per seat" → "Cost share per seat", "Your price (up to $1.65)" → "Share per seat (up to $1.65)" (07 §8.2's "cost share", 07:1152). Design fix for 05:400, 05:786, 05:816, 05:818.
- **r2-18 The new token for #F1F1F6 is named `ext.chatBubbleTheirs`** (D-6; X9): `tokens.json` keeps its extensions under `color.ext.*` (for example `ext.link`), and the token goes in by a token PR with its contrast pair (07 §12.7). Design fix for 07:860.

### 6.3 What the student must still decide before item 4 or 9 can turn green

Nothing (r2). Each point r1 left here is closed by a decision in §6.2: D-12 by r2-11, D-14 by r2-8, D-18 by r2-14, D-19 by r2-9, D-20 by r2-10; the DR-1 and DR-12 exceptions by r2-5 and the M12 empty state by r2-15; the r1 decisions by r2-4 and the [P] names by r2-16. The student can overturn any of them. M61 is redrawn before B43 (S0-143); its new frames are in §7.

What still needs someone outside this draft: the frames of §7 must be drawn (design work), the lead records the decisions as S0 entries and applies `design-fixes.md`, and real TalkBack and VoiceOver passes need the built app and a tester (07 §9.3).

Ways to make the work list shorter, **not taken** because each needs a design amendment: one phone per extra state, or the iPhone's 320 dp, 200 % and long-text frames dropped (amend D7, 07:1351, and item 4's UI-1 wording); a representative set of 320 dp, 200 % and landscape frames instead of one per core screen (amend DR-5 and §9.1 1.3.4, 1.4.4, 1.4.10).

### 6.4 Method and limits

- **Previews:** `build.mjs` always writes `design/canvas/project/*.dc.html` (also with `--preview`), so it was **not run**. A read-only copy of its preview path (`tools/preview.mjs`) wrote the 84 previews into this folder; for the unchanged boards the output is byte-identical to the existing previews (checked on S8-Trips, S6-Results, S3-Messages, after removing one `data-icon` attribute this copy adds). Eight existing previews were older than their sources (S1-People, S3-CardArrival, S4-SignIn, S5-Card, S5-NextRide, S7-Seats, S9-Day, Screen-M11-Home); the fresh ones were used.
- **Measurement:** headless Chrome loaded each preview with `tools/measure.js` and dumped the DOM (`tools/runmeasure.mjs` → `data/*.json`): every phone frame (overflow-hidden element 320–412 wide), its label, every control with a role or an `aria-label` (size, position, name, state), headings, every visible text with its colour, fill and WCAG ratio, clipped text. `tools/targets.mjs` checked room for a 48 dp hit area; `tools/chips.js` measured the unmarked chips on six boards.
- **r1 additions:** the day chips re-measured on S7-Time, S6-WhereTo and S3-Forms (`node tools/runchips.mjs`; S7-Route timed out); time ranges, deadline strings and person names scanned over every frame text in `data/*.json` (the S6-Results range's code points read as U+2009 U+2013 U+2009); the board sources searched for the same strings; the design docs read again at the lines cited. The checklist is generated by `tools/gen-checklist.mjs` (its work list from `tools/worklist.mjs`).
- **r2 additions:** every line reference moved from commit 34b17cd to 169ef30 (then the same lines at 697c600: the round started at 169ef30 and the branch was then rebased, but `git diff 169ef30 697c600 -- docs/design docs/concept` changes only 07 lines 1073, 1078–1079 and 1081 in place, none of them cited, so every cited line number is the same at both) by `r2work/remap.mjs` (the moves come from `git diff -U0 34b17cd 169ef30 -- docs/design docs/concept`: one line inserted in 07 after old line 1072 and one after old 1085, two in 05 after old 1874, one appended to the index), and the moved lines spot-checked at HEAD; S7-Route's day chips measured with a longer timeout (`node r2work/runchips-long.mjs S7-Route`); the given-name strings scanned over every frame text and control name (`node r2work/given.mjs data`); the design amendments checked against `git show 697c600:<file>` (`node r2work/design-fixes.mjs C:/dev/cousj 697c600`: 51 rows, 0 problems; `node r2work/apply-test.mjs C:/dev/cousj 697c600`: 51 applied, 0 failed).
- **Visual review:** full-size screenshots (`shots1/`) cropped per frame (`strips/`, 0.62–0.8 scale) and read board by board; board prose read from the sources (`prose/`).
- **Limits:** the board HTML's roles are a stand-in for React Native roles; controls drawn without a role (tab items, filter and day chips, list rows) were checked by eye and, for chips, by a sample; contrast covers text, with text over the map images excluded (the map chips and labels are §3.2.5 pairs); DR-2 covers colours and text sizes, not component identity, which was judged by eye; nothing was run in the repo (no `tokens:test`); the extras X1–X7 and the console were not checked; S11-Safety #1, #3 and #7 are the sheet layers of #0, #2 and #6. The state list of each screen in §7 follows the per-screen DR-3 findings; where those findings named a button's busy look, it was left to the component library.

## 7. Work list: what must be drawn to turn items 4 and 9 green (added in r1, rules 3 and 4 changed in r2)

Items 4 and 9 stay **RED** until every row below is drawn or changed. The list is the smallest set that 07 §12.6 and the DR rules (07 §12.5) ask for. Where a rule could be read more widely and no line forbids the narrow reading, the narrow reading is taken and recorded as a decision (§6.2).

How the rows were chosen:

1. **DR-3 states** (07:1481): default, loading, empty, error and offline, only those that apply to the screen (05 §4.1, 05:384–388), plus the states 07 §12.2 names for it (M15 and M35 without the Verified mark, 07:1383 and 07:1395; M31's late reason, 07:1392; M36's live states, 07:1396; M42's read-only state, 07:1401). Each state on **both phones**: item 4 asks the screen "with all states … at 360 × 800 and 393 × 852" (07:1499), and D7 draws "one artboard per state … each drawn at 360 × 800 in Android chrome and 393 × 852 in iOS chrome" (07:1351). One error frame per screen, not one per error code. A button's busy look is a component state (05:487; item 3), not a screen frame. r2 adds loading to M06 (it reads `get_legal_document`, 05:665) and M29 (it reads `get_ride_request`, 05:920) (decision r2-7).
2. **States drawn on one phone only:** the other phone (UI-1, 07:1499).
3. **DR-5** (07:1483), changed in r2: one 320 dp frame and one 200 % text frame per F2 screen, on the default state, on **both phones**. D7 lists "long text, 200 % text, 320 dp" among its states and draws each state "at 360 × 800 in Android chrome and 393 × 852 in iOS chrome" (07:1351). §9.1 1.4.4 names both platforms: "iOS Dynamic Type per text style" and "Android sp … to 200 %", checked with "iOS at the largest accessibility size (AX5) where the simulator lane allows" (07:1192). The 320 dp state sets the frame's width, so it is drawn 320 wide in each platform's chrome, at the phone's own height (320 × 800 Android, 320 × 852 iOS). Decision r2-1 replaces r1-3, which had put both on Android only.
4. **DR-4** (07:1482), changed in r2: on every screen that shows names, places or notes, a **long-text frame of its own** on both phones (D7's "long text" state, 07:1351), at the phone's normal size: a 40-character name with the Verified check after the wrap, "Maya K." on map chips and the stop list, 2-line place labels and a 200-character note, as far as the screen shows them. r1 had folded it into the 320 dp frame.
5. **§9.1 1.3.4** (07:1189): one landscape frame per core screen, on the default state, Android (the landscape pass is on the Android phone, 07:1223). Item 9 only. Landscape is not one of D7's states, and 07:1189 asks "one landscape screenshot per core screen".
6. **DR-14** (07:1492) asks the EnvRibbon "in frames of demo builds"; it does not ask a demo-build frame of every screen. The ribbon is one fixed 24 dp bar under the status bar (07:875), so only the top of the layout changes from screen to screen. One ribbon frame per top-of-screen layout, on both phones: 5 layouts, 10 frames. DR-14's ribbon part turns green for every screen of a layout once its two frames exist.
7. **F1 screens** with no frame (M02-D, M66b): one F1 frame each, without chrome (UI-1 is for F2 screens, 07:1365; F1 is "greyscale, no brand, system font", 07:1441).

Not in the list, because no rule asks them at UD-READY: a focused-field frame for §9.1 2.4.7 and 2.4.11 (both are checked by a "keyboard pass" in code, 07:1197–1198); an iPhone landscape frame; one frame per error code.

**Totals:** 560 new frames: 196 state frames (98 states missing on both phones: DR-3 states, the states 07 §12.2 names, and the default frames of the screens with none), 55 frames of states drawn on one phone only (UI-1), 94 at 320 dp (both phones), 94 at 200 % text (both phones), 62 long-text frames (both phones, on the 31 screens where DR-4 applies), 47 in landscape, 2 F1 frames, 10 EnvRibbon frames. Item 4 needs every row marked 4; item 9 needs the rows marked 9 and X18.

### 7.1 New frames

| # | Screen | Frame (state or variant) | Platform and size | Rule | Item |
|---|---|---|---|---|---|
| W1 | M01 | splash | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W2 | M01 | slow start "Starting…" | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W3 | M01 | can't reach CoUSJ | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W4 | M01 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W5 | M01 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W6 | M01 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W7 | M01 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W8 | M01 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W9 | M02 | sign-in cancelled | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W10 | M02 | offline | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W11 | M02 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W12 | M02 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W13 | M02 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W14 | M02 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W15 | M02 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W16 | M03 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W17 | M03 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W18 | M03 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W19 | M03 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W20 | M03 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W21 | M06 | loading (the legal documents, 05:665) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W22 | M06 | loading (the legal documents, 05:665) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W23 | M06 | error (accepting fails) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W24 | M06 | error (accepting fails) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W25 | M06 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W26 | M06 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W27 | M06 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W28 | M06 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W29 | M06 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W30 | M06 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W31 | M06 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W32 | M07 | default (at the first request) | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W33 | M07 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W34 | M07 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W35 | M07 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W36 | M07 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W37 | M07 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W38 | M08 | error (attesting fails) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W39 | M08 | error (attesting fails) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W40 | M08 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W41 | M08 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W42 | M08 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W43 | M08 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W44 | M08 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W45 | M08 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W46 | M08 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W47 | M09 | suspended | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W48 | M09 | closed | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W49 | M09 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W50 | M09 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W51 | M09 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W52 | M09 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W53 | M09 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W54 | M10 | update required | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W55 | M10 | maintenance | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W56 | M10 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W57 | M10 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W58 | M10 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W59 | M10 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W60 | M10 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W61 | M68 | default (not drawn yet) | Android 360 × 800 | item 4 (no frame yet), UI-1 | 4 |
| W62 | M68 | default (not drawn yet) | iPhone 393 × 852 | item 4 (no frame yet), UI-1 | 4 |
| W63 | M68 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W64 | M68 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W65 | M68 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W66 | M68 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W67 | M68 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W68 | M11 | "How CoUSJ works" sheet | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W69 | M11 | offline | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W70 | M11 | loading | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W71 | M11 | map failed | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W72 | M11 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W73 | M11 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W74 | M11 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W75 | M11 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W76 | M11 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W77 | M11 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W78 | M11 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W79 | M12 | empty | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W80 | M12 | offline | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W81 | M12 | failed, nothing loaded | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W82 | M12 | failed refresh over earlier data | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W83 | M12 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W84 | M12 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W85 | M12 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W86 | M12 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W87 | M12 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W88 | M12 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W89 | M12 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W90 | M13 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W91 | M13 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W92 | M13 | empty | Android 360 × 800 | DR-3, UI-1 | 4 |
| W93 | M13 | empty | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W94 | M13 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W95 | M13 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W96 | M13 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W97 | M13 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W98 | M13 | Sent and History | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W99 | M13 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W100 | M13 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W101 | M13 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W102 | M13 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W103 | M13 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W104 | M13 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W105 | M13 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W106 | M14 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W107 | M14 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W108 | M14 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W109 | M14 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W110 | M14 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W111 | M14 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W112 | M14 | empty | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W113 | M14 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W114 | M14 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W115 | M14 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W116 | M14 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W117 | M14 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W118 | M14 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W119 | M14 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W120 | M15 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W121 | M15 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W122 | M15 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W123 | M15 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W124 | M15 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W125 | M15 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W126 | M15 | without the Verified mark (07:1383) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W127 | M15 | without the Verified mark (07:1383) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W128 | M15 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W129 | M15 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W130 | M15 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W131 | M15 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W132 | M15 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W133 | M15 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W134 | M15 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W135 | M44 | error (saving fails) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W136 | M44 | error (saving fails) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W137 | M44 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W138 | M44 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W139 | M44 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W140 | M44 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W141 | M44 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W142 | M44 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W143 | M44 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W144 | M44 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W145 | M44 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W146 | M16 | loading (the drive-time estimate) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W147 | M16 | loading (the drive-time estimate) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W148 | M16 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W149 | M16 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W150 | M16 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W151 | M16 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W152 | M16 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W153 | M16 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W154 | M16 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W155 | M16 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W156 | M16 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W157 | M17 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W158 | M17 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W159 | M17 | error (pin_off_road or pin_out_of_area) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W160 | M17 | error (pin_off_road or pin_out_of_area) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W161 | M17 | location permission denied (S-PERM, 05:388) | Android 360 × 800 | DR-3 (05 S-PERM), UI-1 | 4 |
| W162 | M17 | location permission denied (S-PERM, 05:388) | iPhone 393 × 852 | DR-3 (05 S-PERM), UI-1 | 4 |
| W163 | M17 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W164 | M17 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W165 | M17 | first time, tip open | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W166 | M17 | fourth time, "About this point" | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W167 | M17 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W168 | M17 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W169 | M17 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W170 | M17 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W171 | M17 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W172 | M17 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W173 | M17 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W174 | M19 | empty (no car yet) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W175 | M19 | empty (no car yet) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W176 | M19 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W177 | M19 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W178 | M19 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W179 | M19 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W180 | M19 | price sheet (X3) | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W181 | M19 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W182 | M19 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W183 | M19 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W184 | M19 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W185 | M19 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W186 | M19 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W187 | M19 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W188 | M20 | error (publishing fails) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W189 | M20 | error (publishing fails) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W190 | M20 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W191 | M20 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W192 | M20 | default, not under a sheet | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W193 | M20 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W194 | M20 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W195 | M20 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W196 | M20 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W197 | M20 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W198 | M20 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W199 | M20 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W200 | M21 | default, not under a sheet | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W201 | M21 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W202 | M21 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W203 | M21 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W204 | M21 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W205 | M21 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W206 | M38 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W207 | M38 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W208 | M38 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W209 | M38 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W210 | M38 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W211 | M22 | empty (no campus matches) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W212 | M22 | empty (no campus matches) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W213 | M22 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W214 | M22 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W215 | M22 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W216 | M22 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W217 | M22 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W218 | M22 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W219 | M22 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W220 | M22 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W221 | M22 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W222 | M22 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W223 | M22 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W224 | M22 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W225 | M22 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W226 | M23 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W227 | M23 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W228 | M23 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W229 | M23 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W230 | M23 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W231 | M23 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W232 | M23 | peek | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W233 | M23 | empty (no driver yet) | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W234 | M23 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W235 | M23 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W236 | M23 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W237 | M23 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W238 | M23 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W239 | M23 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W240 | M23 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W241 | M24 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W242 | M24 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W243 | M24 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W244 | M24 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W245 | M24 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W246 | M24 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W247 | M24 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W248 | M24 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W249 | M24 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W250 | M24 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W251 | M24 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W252 | M26 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W253 | M26 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W254 | M26 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W255 | M26 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W256 | M26 | request pending | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W257 | M26 | driver, half | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W258 | M26 | booked passenger, half | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W259 | M26 | offline | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W260 | M26 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W261 | M26 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W262 | M26 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W263 | M26 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W264 | M26 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W265 | M26 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W266 | M26 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W267 | M27 | error (trip_full) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W268 | M27 | error (trip_full) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W269 | M27 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W270 | M27 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W271 | M27 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W272 | M27 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W273 | M27 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W274 | M27 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W275 | M27 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W276 | M27 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W277 | M27 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W278 | M28 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W279 | M28 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W280 | M28 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W281 | M28 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W282 | M28 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W283 | M28 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W284 | M28 | peek | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W285 | M28 | half | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W286 | M28 | after inviting | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W287 | M28 | "Invite anyway?" | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W288 | M28 | empty (nobody yet) | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W289 | M28 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W290 | M28 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W291 | M28 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W292 | M28 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W293 | M28 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W294 | M28 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W295 | M28 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W296 | M29 | loading (the request, 05:920) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W297 | M29 | loading (the request, 05:920) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W298 | M29 | error (no longer open) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W299 | M29 | error (no longer open) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W300 | M29 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W301 | M29 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W302 | M29 | driver view | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W303 | M29 | passenger invited | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W304 | M29 | would make you late | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W305 | M29 | "Accept anyway?" | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W306 | M29 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W307 | M29 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W308 | M29 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W309 | M29 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W310 | M29 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W311 | M29 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W312 | M29 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W313 | M30 | error (seats_below_booked) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W314 | M30 | error (seats_below_booked) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W315 | M30 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W316 | M30 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W317 | M30 | default (weekly trip) | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W318 | M30 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W319 | M30 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W320 | M30 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W321 | M30 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W322 | M30 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W323 | M30 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W324 | M30 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W325 | M31 | driver cancelling late, with the reason (07:1392) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W326 | M31 | driver cancelling late, with the reason (07:1392) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W327 | M31 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W328 | M31 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W329 | M31 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W330 | M31 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W331 | M31 | driver, weekly scope | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W332 | M31 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W333 | M31 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W334 | M31 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W335 | M31 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W336 | M31 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W337 | M31 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W338 | M31 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W339 | M32 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W340 | M32 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W341 | M32 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W342 | M32 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W343 | M32 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W344 | M32 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W345 | M32 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W346 | M32 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W347 | M32 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W348 | M32 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W349 | M32 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W350 | M35 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W351 | M35 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W352 | M35 | without the Verified mark (07:1395) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W353 | M35 | without the Verified mark (07:1395) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W354 | M35 | default sheet | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W355 | M35 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W356 | M35 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W357 | M35 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W358 | M35 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W359 | M35 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W360 | M35 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W361 | M35 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W362 | M36 | "Ride hasn't started yet" (07:1396) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W363 | M36 | "Ride hasn't started yet" (07:1396) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W364 | M36 | start zone, car hidden (07:1396) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W365 | M36 | start zone, car hidden (07:1396) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W366 | M36 | stale "Last position 3 min ago" (07:1396, 05:420) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W367 | M36 | stale "Last position 3 min ago" (07:1396, 05:420) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W368 | M36 | "Running late" (07:1396) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W369 | M36 | "Running late" (07:1396) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W370 | M36 | "Sharing ended (time limit)" (07:1396) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W371 | M36 | "Sharing ended (time limit)" (07:1396) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W372 | M36 | "Live location not shared for this trip" (05:420) | Android 360 × 800 | 05 §4.3 live state, UI-1 | 4 |
| W373 | M36 | "Live location not shared for this trip" (05:420) | iPhone 393 × 852 | 05 §4.3 live state, UI-1 | 4 |
| W374 | M36 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W375 | M36 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W376 | M36 | driver at peek | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W377 | M36 | booked passenger, live | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W378 | M36 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W379 | M36 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W380 | M36 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W381 | M36 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W382 | M36 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W383 | M36 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W384 | M36 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W385 | M37 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W386 | M37 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W387 | M37 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W388 | M37 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W389 | M37 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W390 | M39 | driver: Mark absent | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W391 | M39 | passenger: Driver didn't come | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W392 | M39 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W393 | M39 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W394 | M39 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W395 | M39 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W396 | M39 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W397 | M39 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W398 | M39 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W399 | M40 | driver | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W400 | M40 | passenger | Android 360 × 800 | UI-1 (the other phone) | 4 |
| W401 | M40 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W402 | M40 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W403 | M40 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W404 | M40 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W405 | M40 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W406 | M40 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W407 | M40 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W408 | M41 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W409 | M41 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W410 | M41 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W411 | M41 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W412 | M41 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W413 | M41 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W414 | M41 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W415 | M41 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W416 | M41 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W417 | M41 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W418 | M41 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W419 | M42 | read-only (07:1401) | Android 360 × 800 | 07 §12.2 state, UI-1 | 4 |
| W420 | M42 | read-only (07:1401) | iPhone 393 × 852 | 07 §12.2 state, UI-1 | 4 |
| W421 | M42 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W422 | M42 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W423 | M42 | offline (message queued) | Android 360 × 800 | DR-3, UI-1 | 4 |
| W424 | M42 | offline (message queued) | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W425 | M42 | the evening before, no chips | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W426 | M42 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W427 | M42 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W428 | M42 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W429 | M42 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W430 | M42 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W431 | M42 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W432 | M42 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W433 | M43 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W434 | M43 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W435 | M43 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W436 | M43 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W437 | M43 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W438 | M43 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W439 | M43 | empty | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W440 | M43 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W441 | M43 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W442 | M43 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W443 | M43 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W444 | M43 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W445 | M43 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W446 | M43 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W447 | M58 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W448 | M58 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W449 | M58 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W450 | M58 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W451 | M58 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W452 | M59 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W453 | M59 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W454 | M59 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W455 | M59 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W456 | M59 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W457 | M59 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W458 | M59 | default | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W459 | M59 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W460 | M59 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W461 | M59 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W462 | M59 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W463 | M59 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W464 | M60 | default (not drawn yet) | Android 360 × 800 | item 4 (no frame yet), UI-1 | 4 |
| W465 | M60 | default (not drawn yet) | iPhone 393 × 852 | item 4 (no frame yet), UI-1 | 4 |
| W466 | M60 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W467 | M60 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W468 | M60 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W469 | M60 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W470 | M60 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W471 | M60 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W472 | M60 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W473 | M60 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W474 | M60 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W475 | M60 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W476 | M60 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W477 | M61 | default, redrawn for S0-143 (Delete disabled only by the typed e-mail) | Android 360 × 800 | S0-143 (redraw), UI-1 | 4 |
| W478 | M61 | default, redrawn for S0-143 (Delete disabled only by the typed e-mail) | iPhone 393 × 852 | S0-143 (redraw), UI-1 | 4 |
| W479 | M61 | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W480 | M61 | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W481 | M61 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W482 | M61 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W483 | M61 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W484 | M61 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W485 | M61 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W486 | M61 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W487 | M61 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W488 | M61 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W489 | M61 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W490 | M62 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W491 | M62 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W492 | M62 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W493 | M62 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W494 | M62 | sheet 1, "Report Karim Haddad" | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W495 | M62 | sheet 2, details | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W496 | M62 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W497 | M62 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W498 | M62 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W499 | M62 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W500 | M62 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W501 | M62 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W502 | M62 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W503 | M62b | default (not drawn yet) | Android 360 × 800 | item 4 (no frame yet), UI-1 | 4 |
| W504 | M62b | default (not drawn yet) | iPhone 393 × 852 | item 4 (no frame yet), UI-1 | 4 |
| W505 | M62b | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W506 | M62b | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W507 | M62b | empty | Android 360 × 800 | DR-3, UI-1 | 4 |
| W508 | M62b | empty | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W509 | M62b | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W510 | M62b | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W511 | M62b | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W512 | M62b | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W513 | M62b | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W514 | M62b | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W515 | M62b | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W516 | M62b | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W517 | M62b | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W518 | M62b | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W519 | M62b | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W520 | M63 | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W521 | M63 | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W522 | M63 | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W523 | M63 | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W524 | M63 | default sheet | iPhone 393 × 852 | UI-1 (the other phone) | 4 |
| W525 | M63 | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W526 | M63 | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W527 | M63 | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W528 | M63 | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W529 | M63 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W530 | M63 | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W531 | M63 | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W532 | M63b | default (not drawn yet) | Android 360 × 800 | item 4 (no frame yet), UI-1 | 4 |
| W533 | M63b | default (not drawn yet) | iPhone 393 × 852 | item 4 (no frame yet), UI-1 | 4 |
| W534 | M63b | loading | Android 360 × 800 | DR-3, UI-1 | 4 |
| W535 | M63b | loading | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W536 | M63b | empty | Android 360 × 800 | DR-3, UI-1 | 4 |
| W537 | M63b | empty | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W538 | M63b | error | Android 360 × 800 | DR-3, UI-1 | 4 |
| W539 | M63b | error | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W540 | M63b | offline | Android 360 × 800 | DR-3, UI-1 | 4 |
| W541 | M63b | offline | iPhone 393 × 852 | DR-3, UI-1 | 4 |
| W542 | M63b | default, 320 dp | Android chrome, 320 × 800 (320 dp wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W543 | M63b | default, 320 dp | iOS chrome, 320 × 852 (320 pt wide) | DR-5; §9.1 1.4.10; D7 (both phones, r2-1) | 4, 9 |
| W544 | M63b | default, text at 200 % | Android 360 × 800, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W545 | M63b | default, text at 200 % | iPhone 393 × 852, text at 200 % | DR-5; §9.1 1.4.4; D7 (both phones, r2-1) | 4, 9 |
| W546 | M63b | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | Android 360 × 800 | DR-4; D7 (both phones, r2-1) | 4 |
| W547 | M63b | long text: a 40-character name with the Verified check after the wrap, 2-line place labels, a 200-character note, "Maya K." on map chips and the stop list (as far as the screen shows them) | iPhone 393 × 852 | DR-4; D7 (both phones, r2-1) | 4 |
| W548 | M63b | default, landscape | Android landscape, 800 × 360 | §9.1 1.3.4 | 9 |
| W549 | M02-D | the Keycloak demo page: CoUSJ mark, "Demo sign-in, fictitious accounts" (07:1372) | F1 wireframe (no chrome) | item 4 at F1 | 4 |
| W550 | M66b | About / Credits: the full USJ logo, the authors, licences and map credits (07:1405) | F1 wireframe (no chrome) | item 4 at F1 | 4 |
| W551 | M12 | EnvRibbon over a tab screen with a large title | Android 360 × 800 | DR-14 | 4 |
| W552 | M12 | EnvRibbon over a tab screen with a large title | iPhone 393 × 852 | DR-14 | 4 |
| W553 | M16 | EnvRibbon over a stack page with the small app bar | Android 360 × 800 | DR-14 | 4 |
| W554 | M16 | EnvRibbon over a stack page with the small app bar | iPhone 393 × 852 | DR-14 | 4 |
| W555 | M36 | EnvRibbon over a full-map screen (floating Back and Emergency) | Android 360 × 800 | DR-14 | 4 |
| W556 | M36 | EnvRibbon over a full-map screen (floating Back and Emergency) | iPhone 393 × 852 | DR-14 | 4 |
| W557 | M11 | EnvRibbon over Home's map and the bell row | Android 360 × 800 | DR-14 | 4 |
| W558 | M11 | EnvRibbon over Home's map and the bell row | iPhone 393 × 852 | DR-14 | 4 |
| W559 | M02 | EnvRibbon over a page without a bar (sign-in) | Android 360 × 800 | DR-14 | 4 |
| W560 | M02 | EnvRibbon over a page without a bar (sign-in) | iPhone 393 × 852 | DR-14 | 4 |

### 7.2 Changes to frames that already exist (no new frame)

| # | Screens | Change | Rule | Item |
|---|---|---|---|---|
| X1 | M13, M14, M23, M26, M28, M29, M31, M32, M35, M36, M43 | Replace the people who are not demo-facing personas (G16): Rami Fares, Georges Abi Nader, Elie Nassar, Nour Saliba, and Rita Saad outside search. On the stop list (S9-Day#1) the replacement is written in the short form (X4) | 02 §14.3 (02:2229); 07 §12.3 (07:1445) | 4 |
| X2 | M44, M58, M59, M61 | Draw the Android status bar on S11-Profile#2, S11-Privacy#0, #2, #4 (G10) | UI-1 (07:1365) | 4 |
| X3 | M13, M29, M43 | Thin spaces around the en dash of every time range: S8-Requests#0/#1, S8-Accept#1, S10-Inbox#0/#1 | S0-63; 07 §8.4 (07:1168) | 4 |
| X4 | M26, M32, M36, M39, M40, M43, M62 | Name forms (r2-2): the full name in every ride-context string: "Message Karim" → "Message Karim Haddad" (the bar on S8-TripPage#1/#2, S8-Changes#2/#3, S9-Day#3, S9-Arrival#1, S9-NoShow#1); "Karim changed Monday's trip" → "Karim Haddad changed Monday's trip" (S8-Changes#2/#3, S10-Inbox#0/#1); "Pickup … with Karim" → "with Karim Haddad" (S10-Inbox#0/#1); "Maya can contest within 24 h." → "Maya Khoury can contest within 24 h." (S9-NoShow#0); "Report that Karim didn't come?" and "Karim can contest within 24 h." → "Karim Haddad" (S9-NoShow#1); "goes to Karim" and "Rate Karim" → "Karim Haddad" (S9-Arrival#1); "Also block Karim" and "Karim isn't told who reported." → "Karim Haddad" (S11-Safety#2/#3). The short form on the stop list: the plain row "Rami Fares" on S9-Day#1 → a persona's short form, for example "Rana N." (with X1) | APP-CONCEPT:44; S0-34 (index:1339); 07 §8.2 (07:1148); 05 §4.3 (05:424); 07 §5.4 (07:749); 05 P3 (05:401) | 4 |
| X5 | M27 | Remove "Expires at 07:10 if Karim doesn't answer." (S6-Detail#2/#3) | S0-109 (2), index:1414 | 4 |
| X6 | M17, M19 | Reword the banned words: drop "Tip:" (S6-Pin#0, S7-Route#2; S0-92's tip text has none, index:1397); "Price per seat" → "Cost share per seat" and "Your price (up to $1.65)" → "Share per seat (up to $1.65)" (S7-Seats#2, X3; 07 §8.2's "cost share", 07:1152) | 07 §8.3 (07:1158) | 4 |
| X7 | M16 | Remove the grey line under "Every week" (S7-Route, S7-Time) | S0-142b | 4 |
| X8 | M26 | "Report trip" in navy, not teal (S3-MapSheet#2/#5) | S0-76 | 4 |
| X9 | M28, M29, M42 | Fills from tokens: #F1F1F8 (S7-Find selected row), #F3F3F8 (S8-Accept note); #F1F1F6 (S10-Conversation, their bubbles and day chips) gets one new token (D-6) | DR-2; S0-120 | 4 |
| X10 | M09, M10, M15 | Icons from the icon map: `delete-outline` (M09), `cancel` (M15 Blocked members), the Emergency icon of S0-113b on M10 (D-7) | DR-8; 07 §4 | 4, 9 |
| X11 | M11, M17, M23, M26, M28, M29, M36 | Draw the MapControls at peek and half; on Home, zoom in and zoom out above the attribution (r2-12) | DR-9; §9.1 2.5.1; S0-66 | 4, 9 |
| X12 | M24, M27, M35, M37, M40, M41, M62 | A visible Close button on each task sheet (r2-8, D-14) | APP-CONCEPT:100; §9.1 2.5.7; 05 §4.6 | 4, 9 |
| X13 | M36, M42 | Quick replies: the visible "More" chevron and the menu with the full set | 07 §5.8 (07:863); §9.1 1.4.10 | 4, 9 |
| X14 | M16, M22 | Day chips without sideways scroll at 320 dp (they already overflow at 360 dp and 393 pt): the chips wrap onto a second line (r2-13) | §9.1 1.4.10 (07:1193) | 9 |
| X15 | M06, M41 | 48 dp targets: the two tick-box rows (S4-FirstRun#0/#1), the four reason rows (S9-Arrival#2/#3) | DR-6; §9.1 2.5.8; 07 §3.4 | 4, 9 |
| X16 | M40 | The TEST MODE strip when amounts show (S9-Arrival#0/#1, X6) | DR-14; 05 §4.7 (05:516) | 4 |
| X17 | M66 | List its states (loading, failed, offline) beside the frame: F1 asks "real states listed" | 07 §12.3 (07:1441); 05 M66 reads `get_legal_document` | 4 |
| X18 | every F2 screen | The annotation: a11y-annotations.md, accepted with its [P] names (r2-16), extended to every frame added from this list (see §7.3) | item 9 (07:1504); D12 (07:1356); DR-6 (07:1484) | 4, 9 |
| X19 | M13, M14, M15 | Remove the bell from the headers of Requests, Chats and Profile (S8-Requests, S10-Chats, S11-Profile); the bell stays on Home and Trips (r2-14, D-18) | 05 §3.3 (05:278, 05:362–363) | 4 |
| X20 | M01 | The can't-reach state (S4-Blocked#2): "Get help" as a text button at the bottom, in the same place as M12's error (r2-10, D-20) | 05 S-ERR (05:386); 07 §9.1 3.2.6 (07:1205); DR-12 | 4, 9 |
| X21 | M12 | The empty state (S8-Trips#2): "Find a ride" filled as the one primary action, "Offer a ride" outlined (r2-15) | DR-1; 05 S-EMPTY "at most one primary action" (05:385); 05 M12 (05:735) | 4 |

### 7.3 Item 9: can `a11y-annotations.md` itself be "the annotations"?

- **07 §12.6 item 9 reads:** "the mock-up-checkable rows of §9.1 are green; the annotations exist" (07:1504). It names no medium. A document keyed to the frames is an annotation set, so **by item 9's own words, yes**.
- **Two other lines point at the frames.** D12, the step whose output item 9 checks, delivers "Annotated frames: focus order, accessible names for icon-only buttons, headers, live regions" (07:1356), and F2 lists "accessibility annotations" as part of a frame (07:1442). DR-6 asks only for a label "in the annotation" (07:1484), which a document meets.
- **So the document serves when three things hold:** (1) it is accepted, including every [P] (proposed) name (decision r2-16; the student can overturn it); (2) it covers every frame, including the new frames of §7.1: the state frames reuse its patterns P13–P16, and the 320 dp, 200 %, long-text and landscape frames, on both phones, keep the default frame's order and names and note only what changes; (3) every entry names its frame as board#frame, as it does today.
- **Decided (r1-6, r2-16):** it is accepted; the lead records in an S0 that D12's "annotated frames" may be this companion document and applies the design fix for 07:1356 (`design-fixes.md`). Until then, D12's wording asks for the annotations drawn on the frames: an overlay on every F2 frame, but no new frame.
- **What the document cannot do:** turn green a §9.1 row that needs a drawn change (X11–X15, X20) or a frame that does not exist yet (§7.1).

## 8. Frame index (every phone frame found on the locked boards)

Board#n is the n-th phone frame in the board's DOM order; the position is its top-left corner on the board in CSS px (the boards are 1840 wide). Option = the option card the frame sits in.

| Frame | Size | Position | Label above the frame | Option |
|---|---|---|---|---|
| S10-Chats#0 | 360×800 | (80, 420) | Android | R2 / Chosen · like a messaging app / Chosen |
| S10-Chats#1 | 393×852 | (472, 420) | iPhone | R2 / Chosen · like a messaging app / Chosen |
| S10-Chats#2 | 360×800 | (80, 1500) | Android | ✓ / Already decided: no chats yet |
| S10-Conversation#0 | 360×800 | (80, 420) | Android · trip day | H1 / Chosen · the trip under the name (05) / Chosen |
| S10-Conversation#1 | 393×852 | (472, 420) | iPhone | H1 / Chosen · the trip under the name (05) / Chosen |
| S10-Conversation#2 | 360×800 | (80, 1500) | Android · the evening before: no chips | Q2 / Chosen · quick replies on trip day only / Chosen |
| S10-Conversation#3 | 393×852 | (472, 1500) | iPhone · trip day: the chips | Q2 / Chosen · quick replies on trip day only / Chosen |
| S10-Inbox#0 | 360×800 | (80, 420) | Android | M2 / Chosen · opening the inbox reads it / Chosen |
| S10-Inbox#1 | 393×852 | (472, 420) | iPhone | M2 / Chosen · opening the inbox reads it / Chosen |
| S10-Inbox#2 | 360×800 | (80, 1500) | Android | ✓ / Already decided: nothing yet |
| S10-Push#0 | 360×800 | (80, 420) | Android | L2 / Chosen · the kind and the time, no names or places / Ch |
| S10-Push#1 | 393×852 | (472, 420) | iPhone | L2 / Chosen · the kind and the time, no names or places / Ch |
| S11-Privacy#0 | 360×800 | (80, 420) | Android | K2 / Chosen · one row that opens it / Chosen |
| S11-Privacy#1 | 393×852 | (472, 420) | iPhone | K2 / Chosen · one row that opens it / Chosen |
| S11-Privacy#2 | 360×800 | (80, 1500) | Android | D2 / Chosen · one page, the e-mail typed to confirm / Chosen |
| S11-Privacy#3 | 393×852 | (472, 1500) | iPhone | D2 / Chosen · one page, the e-mail typed to confirm / Chosen |
| S11-Privacy#4 | 360×800 | (80, 2580) | Android | ✓ / Already decided: Consents (M59) |
| S11-Profile#0 | 360×800 | (80, 420) | Android | P1 / Chosen · centred, with an Edit profile button / Chosen |
| S11-Profile#1 | 393×852 | (472, 420) | iPhone | P1 / Chosen · centred, with an Edit profile button / Chosen |
| S11-Profile#2 | 360×800 | (80, 1500) | Android | ✓ / Chosen · Edit profile (S0-124) / Chosen |
| S11-Profile#3 | 393×852 | (472, 1500) | iPhone | ✓ / Chosen · Edit profile (S0-124) / Chosen |
| S11-Safety#0 | 360×800 | (80, 420) | Android · 1 | R2 / Chosen · two sheets over the chat / Chosen |
| S11-Safety#2 | 360×800 | (472, 420) | Android · 2 | R2 / Chosen · two sheets over the chat / Chosen |
| S11-Safety#4 | 360×800 | (80, 1448) | Android | E1 / Chosen · a full page, white cards / Chosen |
| S11-Safety#5 | 393×852 | (472, 1448) | iPhone | E1 / Chosen · a full page, white cards / Chosen |
| S11-Safety#6 | 360×800 | (80, 2528) | Android | ✓ / Already decided: Block (M63) |
| S11-Settings#0 | 360×800 | (80, 420) | Android | S2 / Chosen · only the settings / Chosen |
| S11-Settings#1 | 393×852 | (472, 420) | iPhone | S2 / Chosen · only the settings / Chosen |
| S11-Settings#2 | 360×800 | (80, 1500) | Android | H1 / Chosen · questions first / Chosen |
| S11-Settings#3 | 393×852 | (472, 1500) | iPhone | H1 / Chosen · questions first / Chosen |
| S11-Settings#4 | 360×800 | (80, 2580) | Android | ✓ / Already decided: a legal document (M66) |
| S12-Cars#0 | 360×800 | (80, 420) | Android | M1 / Chosen · My cars, up to 3 (05) / Chosen |
| S12-Cars#1 | 393×852 | (472, 420) | iPhone | M1 / Chosen · My cars, up to 3 (05) / Chosen |
| S12-Cars#2 | 360×800 | (80, 1500) | Android | F1 / Chosen · one page (05) / Chosen |
| S12-Cars#3 | 393×852 | (472, 1500) | iPhone | F1 / Chosen · one page (05) / Chosen |
| S12-Cars#4 | 360×800 | (80, 2580) | Android | ✓ / Already decided: the photo (M45) |
| S12-Comforts#0 | 360×800 | (80, 394) | Android | G1 / Chosen · a group chat per trip (05) / Chosen |
| S12-Comforts#1 | 393×852 | (472, 394) | iPhone | G1 / Chosen · a group chat per trip (05) / Chosen |
| S12-Comforts#2 | 360×800 | (80, 1474) | Android | P1 / Chosen · a search bar on the map / Chosen |
| S12-Comforts#3 | 393×852 | (472, 1474) | iPhone | P1 / Chosen · a search bar on the map / Chosen |
| S12-Comforts#4 | 360×800 | (80, 2554) | Android | ✓ / Already decided: notification types (M65) |
| S12-Price#0 | 360×800 | (80, 420) | Android | P2 / Chosen · a receipt / Chosen |
| S12-Price#1 | 393×852 | (472, 420) | iPhone | P2 / Chosen · a receipt / Chosen |
| S12-Price#2 | 360×800 | (80, 1500) | Android | I1 / Chosen · a row on Profile, opening your figures / Chose |
| S12-Price#3 | 393×852 | (472, 1500) | iPhone | I1 / Chosen · a row on Profile, opening your figures / Chose |
| S12-Ratings#0 | 360×800 | (80, 446) | Android | T1 / Chosen · the full screen with round icon tiles / Chosen |
| S12-Ratings#1 | 393×852 | (472, 446) | iPhone | T1 / Chosen · the full screen with round icon tiles / Chosen |
| S12-Ratings#2 | 360×800 | (80, 1526) | Android | Q2 / Chosen · a summary card, tiles, then rows / Chosen |
| S12-Ratings#3 | 393×852 | (472, 1526) | iPhone | Q2 / Chosen · a summary card, tiles, then rows / Chosen |
| S12-Wallet#0 | 360×800 | (80, 420) | Android | W2 / Chosen · like a banking app, redesigned / Chosen |
| S12-Wallet#1 | 393×852 | (472, 420) | iPhone | W2 / Chosen · like a banking app, redesigned / Chosen |
| S12-Wallet#2 | 360×800 | (80, 1500) | Android | T1 / Chosen · three amounts and Other (05) / Chosen |
| S12-Wallet#3 | 393×852 | (472, 1500) | iPhone | T1 / Chosen · three amounts and Other (05) / Chosen |
| S12-Wallet#4 | 360×800 | (80, 2580) | Android | ✓ / Already decided: Withdraw (M56) |
| S2-Buttons#0 | 360×426 | (88, 328) | Android (chosen) |  |
| S2-Buttons#1 | 393×160 | (488, 328) | iPhone (unchanged) |  |
| S2-Buttons#2 | 360×280 | (88, 1309) | When a label does not fit |  |
| S2-Cards#0 | 360×344 | (88, 302) | Two ends (chosen) | Tap the driver / The driver row opens the person card: the c |
| S2-IconTiles#0 | 360×419 | (88, 378) | D1 White tile, thin outline |  |
| S2-IconTiles#1 | 360×419 | (541, 378) | D2 White tile, soft shadow Chosen |  |
| S2-IconTiles#2 | 360×419 | (995, 378) | D3 No tile, navy icon only |  |
| S2-Welcome#0 | 360×800 | (88, 328) | W2 (chosen) |  |
| S2-Welcome#1 | 360×800 | (488, 328) | Keylines |  |
| S3-Forms#0 | 360×800 | (80, 446) | Android | F2 / Chosen · a route card, to the campus / Chosen |
| S3-Forms#1 | 393×852 | (472, 446) | iPhone | F2 / Chosen · a route card, to the campus / Chosen |
| S3-Forms#2 | 360×800 | (80, 1458) | Android | F2 / Chosen · after the swap, from the campus / Chosen |
| S3-Forms#3 | 393×852 | (472, 1458) | iPhone | F2 / Chosen · after the swap, from the campus / Chosen |
| S3-Lists#0 | 360×800 | (80, 446) | Android | E / Chosen · R2 rows by day, S2 the state as an icon and a c |
| S3-Lists#1 | 393×852 | (472, 446) | iPhone | E / Chosen · R2 rows by day, S2 the state as an icon and a c |
| S3-MapSheet#0 | 360×800 | (80, 416) | Android · peek |  |
| S3-MapSheet#1 | 360×800 | (472, 416) | Android · half |  |
| S3-MapSheet#2 | 360×800 | (864, 416) | Android · full |  |
| S3-MapSheet#3 | 393×852 | (80, 1256) | iPhone · peek |  |
| S3-MapSheet#4 | 393×852 | (505, 1256) | iPhone · half |  |
| S3-MapSheet#5 | 393×852 | (930, 1256) | iPhone · full |  |
| S3-Messages#0 | 360×800 | (80, 446) | Android | D2 / Chosen · with the wallet (X6) / Chosen |
| S3-Messages#1 | 393×852 | (472, 446) | iPhone | D2 / Chosen · with the wallet (X6) / Chosen |
| S3-Messages#2 | 360×800 | (80, 1458) | Android | D2 / Chosen · without the wallet (Core) / Chosen |
| S3-Messages#3 | 393×852 | (472, 1458) | iPhone | D2 / Chosen · without the wallet (Core) / Chosen |
| S3-Messages#4 | 360×800 | (80, 2538) | Android | M1 / In the sheet, as a strip / Chosen |
| S3-Messages#5 | 393×852 | (472, 2538) | iPhone | M1 / In the sheet, as a strip / Chosen |
| S3-Messages#6 | 360×800 | (80, 3562) | Android |  |
| S3-Messages#7 | 393×852 | (472, 3562) | iPhone |  |
| S3-Shell#0 | 360×800 | (80, 340) | Tab screens: a large title, red badges (T2, B2) Trips (M12) on Android |  |
| S3-Shell#1 | 393×852 | (472, 340) | Tab screens: a large title, red badges (T2, B2) Trips (M12) on Android |  |
| S3-Shell#2 | 360×310 | (80, 1340) | Home: the bell only (H3) Home's header row over the map (M11), top of  |  |
| S3-Shell#3 | 360×150 | (897, 1798) | Already decided, for checking |  |
| S3-States#0 | 360×800 | (80, 446) | Android · Trips | O2 / Chosen · a strip, like TEST MODE / Chosen |
| S3-States#1 | 393×852 | (472, 446) | iPhone · Trip detail | O2 / Chosen · a strip, like TEST MODE / Chosen |
| S3-States#2 | 360×800 | (80, 1526) | Android · nothing loaded yet | E1 / Chosen · centred, like an empty list / Chosen |
| S3-States#3 | 393×852 | (472, 1526) | iPhone · trips loaded earlier | E1 / Chosen · centred, like an empty list / Chosen |
| S3-States#4 | 360×800 | (80, 2550) | Android · loading |  |
| S3-States#5 | 393×852 | (472, 2550) | iPhone · loading |  |
| S4-Blocked#0 | 360×800 | (80, 472) | Android · update required | L1 / Chosen · like the splash / Chosen |
| S4-Blocked#1 | 360×800 | (472, 472) | Android · maintenance | L1 / Chosen · like the splash / Chosen |
| S4-Blocked#2 | 393×852 | (864, 472) | iPhone · can't reach CoUSJ | L1 / Chosen · like the splash / Chosen |
| S4-Blocked#3 | 360×800 | (80, 1552) | Android · suspended | A1 / Chosen · a page, like the first-run page / Chosen |
| S4-Blocked#4 | 393×852 | (472, 1552) | iPhone · closed | A1 / Chosen · a page, like the first-run page / Chosen |
| S4-Driver#0 | 360×800 | (80, 420) | Android · not ticked | D1 / Chosen · a page, like the first-run page / Chosen |
| S4-Driver#1 | 393×852 | (472, 420) | iPhone · both ticked | D1 / Chosen · a page, like the first-run page / Chosen |
| S4-FirstRun#0 | 360×800 | (80, 446) | Android · nothing ticked yet | T / Chosen · the terms box and two tick boxes / Chosen |
| S4-FirstRun#1 | 393×852 | (472, 446) | iPhone · both ticked | T / Chosen · the terms box and two tick boxes / Chosen |
| S4-FirstRun#2 | 360×800 | (80, 1526) | Android | F2 / Chosen · a short second page, About you / Chosen |
| S4-FirstRun#3 | 393×852 | (472, 1526) | iPhone | F2 / Chosen · a short second page, About you / Chosen |
| S4-SignIn#0 | 360×800 | (80, 446) | Android | L1 / Chosen · your layout / Chosen |
| S4-SignIn#1 | 393×852 | (472, 446) | iPhone | L1 / Chosen · your layout / Chosen |
| S4-SignIn#2 | 360×800 | (80, 1526) | Android | G2 / Chosen · a "Signing you in" screen / Chosen |
| S4-SignIn#3 | 393×852 | (472, 1526) | iPhone | G2 / Chosen · a "Signing you in" screen / Chosen |
| S4-SignIn#4 | 360×800 | (80, 2606) | Android | R3 / Chosen · back to the welcome, the error in a box / Chos |
| S4-SignIn#5 | 393×852 | (472, 2606) | iPhone | R3 / Chosen · back to the welcome, the error in a box / Chos |
| S4-SignIn#6 | 360×800 | (80, 3630) | Android · M01 splash |  |
| S4-SignIn#7 | 393×852 | (464, 3630) | iPhone · M01 slow start |  |
| S4-SignIn#8 | 360×800 | (881, 3630) | Android · M02 sign-in cancelled |  |
| S4-SignIn#9 | 393×852 | (1265, 3630) | iPhone · M02 offline |  |
| S5-Attention#0 | 360×800 | (80, 446) | Android · riding today; the driver changed a trip | A1 · M2 / Chosen · a strip at the top of the card, no bottom |
| S5-Attention#1 | 393×852 | (472, 446) | iPhone · driving tomorrow; two requests to answer | A1 · M2 / Chosen · a strip at the top of the card, no bottom |
| S5-Card#0 | 360×800 | (80, 446) | Android | W1 · F1 / Chosen · the field and Offer a ride, attached abov |
| S5-Card#1 | 393×852 | (472, 446) | iPhone | W1 · F1 / Chosen · the field and Offer a ride, attached abov |
| S5-NextRide#0 | 360×800 | (80, 446) | Android · riding, today at 07:39 | N1 · K1 / Chosen · the trip card, on top of the card / Chose |
| S5-NextRide#1 | 393×852 | (472, 446) | iPhone · driving, tomorrow | N1 · K1 / Chosen · the trip card, on top of the card / Chose |
| S5-States#0 | 360×800 | (80, 446) | Android · right after the first-run page | H2 / Chosen · "How CoUSJ works", shown once after the first- |
| S5-States#1 | 393×852 | (472, 446) | iPhone · after Got it: the card of A | H2 / Chosen · "How CoUSJ works", shown once after the first- |
| S5-States#2 | 360×800 | (80, 1470) | Android · offline |  |
| S5-States#3 | 360×800 | (472, 1470) | Android · loading, after 300 ms |  |
| S5-States#4 | 393×852 | (864, 1470) | iPhone · the map failed to load |  |
| S6-Detail#0 | 360×800 | (80, 446) | Android · at peek, zoomed out: the badge | S / Chosen · approximate areas with a badge / Chosen |
| S6-Detail#1 | 393×852 | (472, 446) | iPhone · zoomed in on the stop (zoom 15) | S / Chosen · approximate areas with a badge / Chosen |
| S6-Detail#2 | 360×800 | (80, 1801) | Android | Q1 / Chosen · a sheet over the trip / Chosen |
| S6-Detail#3 | 393×852 | (472, 1801) | iPhone | Q1 / Chosen · a sheet over the trip / Chosen |
| S6-Detail#4 | 360×800 | (80, 2825) | Android · request sent |  |
| S6-Detail#5 | 393×852 | (472, 2825) | iPhone · the first request: notifications |  |
| S6-Pin#0 | 360×800 | (80, 472) | Android · the first time | P1 / Chosen · open the first 3 times, then a row; an approxi |
| S6-Pin#1 | 393×852 | (472, 472) | iPhone · from the fourth time | P1 / Chosen · open the first 3 times, then a row; an approxi |
| S6-Pin#2 | 360×800 | (80, 1552) | Android · at half | N2 / Chosen · no nudge buttons / Chosen |
| S6-Pin#3 | 393×852 | (472, 1552) | iPhone · at half | N2 / Chosen · no nudge buttons / Chosen |
| S6-Post#0 | 360×800 | (80, 420) | Android · from the results: Post my request | V1 · P1 / Chosen · an approximate area for drivers; a short  |
| S6-Post#1 | 393×852 | (472, 420) | iPhone | V1 · P1 / Chosen · an approximate area for drivers; a short  |
| S6-Results#0 | 360×800 | (80, 420) | Android · at half | R2 · H2 / Chosen · no route sketch, no ranking line / Chosen |
| S6-Results#1 | 393×852 | (472, 420) | iPhone · at half | R2 · H2 / Chosen · no route sketch, no ranking line / Chosen |
| S6-Results#2 | 360×800 | (80, 1444) | Android · at peek |  |
| S6-Results#3 | 393×852 | (472, 1444) | iPhone · no driver yet |  |
| S6-WhereTo#0 | 360×800 | (80, 446) | Android | C1 / Chosen · a full page / Chosen |
| S6-WhereTo#1 | 393×852 | (472, 446) | iPhone | C1 / Chosen · a full page / Chosen |
| S6-WhereTo#2 | 360×800 | (80, 1526) | Android | K1 / Chosen · an "Every week" switch on the chosen day / Cho |
| S6-WhereTo#3 | 393×852 | (472, 1526) | iPhone | K1 / Chosen · an "Every week" switch on the chosen day / Cho |
| S7-Find#0 | 360×800 | (80, 420) | Android · at peek | ✓ / Already decided: the passengers on your route |
| S7-Find#1 | 393×852 | (472, 420) | iPhone · at half, Elie selected | ✓ / Already decided: the passengers on your route |
| S7-Find#2 | 360×800 | (80, 1500) | Android · after inviting Maya | I1 / Chosen · Invite sends at once / Chosen |
| S7-Find#3 | 393×852 | (472, 1500) | iPhone · Elie would make you late | I1 / Chosen · Invite sends at once / Chosen |
| S7-Find#4 | 360×800 | (80, 2580) | Android · no request matches | ✓ / Already decided: nobody yet |
| S7-Published#0 | 360×800 | (80, 420) | Android · after Publish | D1 / Chosen · a Published page (05) / Chosen |
| S7-Published#1 | 393×852 | (472, 420) | iPhone · the first time: the notifications sheet | D1 / Chosen · a Published page (05) / Chosen |
| S7-Published#2 | 360×800 | (80, 1500) | Android · the review, after tapping Publish | ✓ / Already decided: live location, asked at the first Publi |
| S7-Published#3 | 393×852 | (472, 1500) | iPhone · the same | ✓ / Already decided: live location, asked at the first Publi |
| S7-Route#0 | 360×800 | (80, 472) | Android · to the campus | L1 / Chosen · the route and the time on one page / Chosen |
| S7-Route#1 | 393×852 | (472, 472) | iPhone · after the swap, the end not set yet | L1 / Chosen · the route and the time on one page / Chosen |
| S7-Route#2 | 360×800 | (80, 1552) | Android · you set your start (the first time) | V2 / Chosen · the exact point, a larger car marker / Chosen |
| S7-Route#3 | 393×852 | (472, 1552) | iPhone · someone searching, zoomed in on your trip | V2 / Chosen · the exact point, a larger car marker / Chosen |
| S7-Seats#0 | 360×800 | (80, 446) | Android · step 2 of 3 | P1 / Chosen · their own page, then a review (05) / Chosen |
| S7-Seats#1 | 393×852 | (472, 446) | iPhone · step 3 of 3, the review | P1 / Chosen · their own page, then a review (05) / Chosen |
| S7-Seats#2 | 360×800 | (80, 1526) | Android · after tapping the price row | Q1 / Chosen · one row, a sheet to change it / Chosen |
| S7-Seats#3 | 393×852 | (472, 1526) | iPhone · the row, step 2 of 3 | Q1 / Chosen · one row, a sheet to change it / Chosen |
| S7-Time#0 | 360×800 | (80, 446) | Android · every Monday | R2 / Chosen · one day, like passengers / Chosen |
| S7-Time#1 | 393×852 | (472, 446) | iPhone · from the campus, every Monday | R2 / Chosen · one day, like passengers / Chosen |
| S7-Time#2 | 360×800 | (80, 1526) | Android · the promise is too early | ✓ / Already decided: the errors, only when needed |
| S7-Time#3 | 393×852 | (472, 1526) | iPhone · today, too soon (it is 9:41) | ✓ / Already decided: the errors, only when needed |
| S8-Accept#0 | 360×800 | (80, 420) | Android · the driver: Maya asks for a seat | A1 / Chosen · Decline beside Accept / Chosen |
| S8-Accept#1 | 393×852 | (472, 420) | iPhone · the passenger: Karim invites you | A1 / Chosen · Decline beside Accept / Chosen |
| S8-Accept#2 | 360×800 | (80, 1500) | Android · Nour would make you late | ✓ / Already decided: a stop that makes you late |
| S8-Accept#3 | 393×852 | (472, 1500) | iPhone · after tapping Accept | ✓ / Already decided: a stop that makes you late |
| S8-Changes#0 | 360×800 | (80, 446) | Android · Edit trip on a weekly trip | W1 / Chosen · Edit and Cancel ask "this day or every Monday" |
| S8-Changes#1 | 393×852 | (472, 446) | iPhone · Cancel trip on a weekly trip | W1 / Chosen · Edit and Cancel ask "this day or every Monday" |
| S8-Changes#2 | 360×800 | (80, 1526) | Android · from the strip "Departure moved · Review" | K1 / Chosen · a sheet over the trip / Chosen |
| S8-Changes#3 | 393×852 | (472, 1526) | iPhone | K1 / Chosen · a sheet over the trip / Chosen |
| S8-Requests#0 | 360×800 | (80, 420) | Android · To answer | R2 / Chosen · the row opens the request / Chosen |
| S8-Requests#1 | 393×852 | (472, 420) | iPhone | R2 / Chosen · the row opens the request / Chosen |
| S8-Requests#2 | 360×800 | (80, 1500) | Android · scrolled to Sent | ✓ / Already decided: Sent and History |
| S8-TripPage#0 | 360×800 | (80, 446) | Android · the driver, at half | T1 / Chosen · rows at the foot of the sheet / Chosen |
| S8-TripPage#1 | 393×852 | (472, 446) | iPhone · Maya, booked, at half | T1 / Chosen · rows at the foot of the sheet / Chosen |
| S8-TripPage#2 | 393×852 | (80, 1526) | iPhone · Maya taps Karim | ✓ / Already decided: the person card |
| S8-Trips#0 | 360×800 | (80, 420) | Android | W2 / Chosen · a repeat line on the trip's card / Chosen |
| S8-Trips#1 | 393×852 | (472, 420) | iPhone | W2 / Chosen · a repeat line on the trip's card / Chosen |
| S8-Trips#2 | 360×800 | (80, 1500) | Android · no trips in the next 7 days | ✓ / Already decided: nothing coming up |
| S9-Arrival#0 | 360×800 | (80, 420) | Android · Karim taps Arrived | A2 / Chosen · a sheet over the trip / Chosen |
| S9-Arrival#1 | 393×852 | (472, 420) | iPhone · Maya, at arrival | A2 / Chosen · a sheet over the trip / Chosen |
| S9-Arrival#2 | 360×800 | (80, 1500) | Android · Karim contests the mark | C2 / Chosen · a sheet / Chosen |
| S9-Arrival#3 | 393×852 | (472, 1500) | iPhone | C2 / Chosen · a sheet / Chosen |
| S9-Day#0 | 360×800 | (80, 446) | Android · the driver, at peek | S2 / Chosen · only the next stop, at peek / Chosen |
| S9-Day#1 | 393×852 | (472, 446) | iPhone · the driver, at half | S2 / Chosen · only the next stop, at peek / Chosen |
| S9-Day#2 | 360×800 | (80, 1526) | Android · the driver | E1 / Chosen · a small red icon on the map / Chosen |
| S9-Day#3 | 393×852 | (472, 1526) | iPhone · Maya, booked | E1 / Chosen · a small red icon on the map / Chosen |
| S9-Navigate#0 | 360×800 | (80, 420) | Android · the first time | N2 / Chosen · choose once, then straight to the app / Chosen |
| S9-Navigate#1 | 393×852 | (472, 420) | iPhone | N2 / Chosen · choose once, then straight to the app / Chosen |
| S9-NoShow#0 | 360×800 | (80, 420) | Android · the driver taps Absent (from 07:46) | W2 / Chosen · the title and one short line / Chosen |
| S9-NoShow#1 | 393×852 | (472, 420) | iPhone · Maya taps "Driver didn't come" (from 07:56) | W2 / Chosen · the title and one short line / Chosen |
