# Brand inputs (Step 0, D1)

| | |
|---|---|
| Status | D1 output, Thu 1 Oct 2026. Moves to `docs/design/brand-inputs.md` in the repo at B01 |
| Owner of the rules | `design/07-ui-design-system.md` §2 (this file records the inputs and their state; 07 says how they are applied) |
| E-mail | Sent to M. El Bitar (the student confirmed on Thu 1 Oct 2026). Item 4 asks for the official logo files and the charte graphique. Answers wanted by Fri 16 Oct 2026; silence means the fallback below stays (AT-3 swaps it in one PR when the files arrive) |

## 1. What we know (researched Sun 27 Sep 2026; sources in 07 §15)

| Item | Finding | Confidence |
|---|---|---|
| Logo | The capitals « USJ » next to a square holding the banyan (the centenarian tree of the CSM botanical garden; the lianas stand for pluralism), since 2016 | Verified (usj.edu.lb/fr/universite/logo) |
| Blue | Pantone 2747, quoted as `#232C69` from the 2018 charte; the logo square on today's site measures `#252F6A` | Secondary source + measurement |
| Taupe | Pantone 7530, quoted as `#A49382`; the logo's tree lines measure `#A69586` | Secondary source + measurement |
| Typeface on the website | Every text element declares `Inter, sans-serif` | Measured |
| Website accent | Red `#C00000` on links and buttons | Measured; not a charte colour as far as we know, and it would collide with the error colour, so it is not used |
| Logo variants | White logos in FR, EN and AR are published on usj.edu.lb | Verified (HTTP 200) |
| Charte graphique | The flipbook is password-protected; the PDF was not read | Unknown until USJ answers |
| The competition's own visual | « En route pour l'USJ ! »: an illustrated phone, navy with teal buttons, a teal car and a green leaf | Observed: the organiser pairs the theme with an eco green and illustration |

## 2. The fallback as first set (Thu 1 Oct 2026, tokens v1.1); superseded, see the note

**Amended Thu 8 Oct 2026 (S0-55): the fallback we design with now is tokens v1.7.1, as 07 §2.2, §3 and §7.1 apply it** (`node scripts/contrast-check.mjs`: "OK: 96 pairs (0 base-map exempt), 5 derived tones, 33 MD3 keys"). Primary is USJ navy `#232C69` since v1.4 (S0-41); teal ink `#007A74` is now `ext.link` (links, text buttons) and good news (`ext.success`). UI text is in the phone’s own fonts; Inter ExtraBold only for brand moments (S0-40). The logo is U3 on the canvas (chosen, needs USJ’s OK, B-5) and the fallback R2 in the repo and the builds; the wordmark is one colour (S0-51, S0-53). Converge is retired (`brand/retired/`). The splash was USJ’s full logo with our car (S0-54); superseded by S0-57, Thu 8 Oct 2026: the splash is USJ’s French colour logo alone, unaltered, centred on white, with no car and no CoUSJ name, and the builds show plain white until USJ sends its logo files (B-3). R2 stays for the app icon only. The table below is the record of Thu 1 Oct 2026. Amended Fri 9 Oct 2026 (S0-60): tokens are now v1.8, which adds the button text roles (Android `button` `titleMedium` 16/24 500 for the 48 dp buttons, the new `buttonLarge` 18/24 500 for the ActionBar's one 56 dp button, the new `buttonText` 14/20 500 for text and segmented buttons; iOS keeps Headline 17/22 Semibold; 07 §3.3); no colour changes, and the check still prints "OK: 96 pairs (0 base-map exempt), 5 derived tones, 33 MD3 keys" (exit 0, run again Fri 9 Oct 2026). Amended Fri 9 Oct 2026 (S0-62): tokens v1.9 adds the text role `screenTitleLarge` (the large titles of the tab screens; 07 §3.3), and the count badges on the tab bar and Home's bell are red, `error` `#BA1A1A` with white `onError` numbers (6.46:1), so red now marks errors, cancellations, Emergency, the live dot and the count badges (the Error row of the table below is the record of Thu 1 Oct 2026; design index S0-62).

**Amended Fri 9 Oct 2026 (S0-59): sign-in is no longer a navy surface.** The welcome screen (M02) is a still picture of the real map of the Beirut campuses under a white bottom sheet; the sheet carries USJ's full French colour logo, unaltered, on white (132 dp of artwork, above the 120 dp minimum of 07 §2.2). M02 has no CoUSJ wordmark and no endorsement lockup, so the CoUSJ logo now appears only on the app icon and About/Credits (M66b), where the stacked lockup stays; the full USJ logo keeps its places (M01, M02, M66b). *Amended Fri 9 Oct 2026 (S0-62): Home has no "by USJ" mark any more (S0-27 amended, 07 OQ-UI-12 settled), so these three are the only places USJ's full logo appears in the app.* Navy stays the colour of the primary button. The hill-road illustration is retired and the app has no illustrations (07 §12.4; `ui-design/design/brand/illustrations/README.txt`).

Reworked on Thu 1 Oct 2026 at the student's request ("more lively and poppy, icons and logos missing"). The lively accents are measured on USJ's own banner for this competition (`banner-covoiturage_0.jpg`: cyan background `#03D2FC`, teal button `#00A39E`, leaf `#6EA44C`), so the palette stays USJ's.

| Role | Value | Rule |
|---|---|---|
| Action (`primary`) | Teal ink `#007A74` (white text 5.20:1) | Filled buttons, links, selection, my pickup pin; one filled teal button per screen |
| Identity (`secondary`, `brand`) | USJ blue `#232C69` | Headlines, navy surfaces (sign-in, splash), the logo, the route on the map, role badges and the tab indicator (`#DFE0FF`) |
| Campaign accents | Sky `#03D2FC`, bright teal `#00A39E`, leaf `#6EA44C` | Sky: hero surfaces with navy text (7.11:1). Bright teal: graphics only (3.12:1 on white). Leaf: art only |
| Success (`tertiary`) | Eco green `#1D6B45` | Confirmed, arrived, Impact USJ later |
| Taupe | `#A49382` decoration; `#6B5B4C` text; `#F1E5D9` container | Never text, icons or borders on light in `#A49382` (2.97:1) |
| Error | `#BA1A1A` | Errors, destructive actions, Emergency only |
| Typeface | Inter 400 / 600 / 800 (SIL OFL 1.1) | ExtraBold for headlines and the trip time; sentence case; nothing below 12 |
| CoUSJ logo | "Converge" mark + outlined wordmark ("Co" teal or sky, "USJ" navy or white), in `ui-design/design/brand/` | Our own asset. The app icon (iOS, Android adaptive and themed) and splash come from the same mark |
| Official USJ logo | USJ's public white EN logo (usj.edu.lb), unaltered, on navy only, in the endorsement lockup | Replaces the earlier placeholder boxes at the student's request. Never recoloured, cropped or rebuilt; kept outside the project folder, so the repo still receives only the files USJ sends |

All values are in `packages/design-tokens/tokens.json` v1.1. `node scripts/contrast-check.mjs` checks the 33 Paper MD3 keys, the 62 contrast pairs and the 5 elevation tones: all passing on Thu 1 Oct 2026 (exit 0); a planted bad colour still turns it red.

## 3. What the charte must answer (checklist for the reply to item 4)

| # | Needed | Fallback now | Answer |
|---|---|---|---|
| B-1 | Digital (sRGB hex) values for the blue and the taupe, and any secondary palette | `#232C69`, `#A49382` | pending |
| B-2 | Typefaces and their licence for embedding in an app | UI text: the system fonts (S0-40); brand moments: Inter ExtraBold (OFL) | pending |
| B-3 | Logo files: vector (SVG/AI/PDF) colour, white and black; FR and EN lockups | Canvas-only PNGs, never in the repo: the white EN logo, USJ's 150-years colour logo (400 × 155, the icon's letters) and the student's French colour logo (625 × 269, the splash; since S0-59, Fri 9 Oct 2026, also the sign-in screen M02) | pending |
| B-4 | Clear space, minimum size, forbidden uses, co-branding rules (a product endorsed by USJ) | 07 §2.2 self-imposed rules (≥ 25 % clear space, ≥ 120 dp lockup, colour logo on white only, white logo on navy only, never altered) | pending |
| B-5 | May a USJ product use the "USJ" letters in its app icon (U3, S0-51)? (The splash part, USJ's full logo with our car across its top (S0-54), was withdrawn Thu 8 Oct 2026, S0-57: the splash now shows USJ's logo alone, unaltered, which B-3 and B-4 cover.) | The fallback mark R2, our own C road, on the icon only (S0-51, S0-53, S0-57) | asked in e-mail 2, Wed 7 Oct 2026 (OQ-EB-48); the splash question (OQ-EB-49) withdrawn, not sent (S0-57) |
| B-6 | Faculty colours, if faculty badges should use them | No faculty colours; the faculty is text | pending |
| — | English or French logo in an English-language app (07 OQ-UI-3) | French in the product (the splash, sign-in, About, the console); English only for English-language material such as the deck | decided by the student, Thu 8 Oct 2026 (S0-56); USJ's French white logo still needed (B-3). *Amended Fri 9 Oct 2026 (S0-59): sign-in now shows the French colour logo on white, so the white logo is needed only where the logo sits on navy, such as the console's wide lockup (C01).* |
| — | The PSG badge's English label (07 OQ-UI-6) | "PSG staff" | moot (S0-19: no member role is shown, so there is no PSG badge) |

When the reply arrives: record each answer here, then AT-3 applies 07 §2.3's swap procedure in one PR.

## 4. Sign-off (D1 done when)

**Amended Sat 17 Oct 2026 (S0-147, design index):** D1 is closed by the student's decision: **no brand fallback**: the student reports USJ's verbal approval to use and adapt its brand freely, and USJ has no official logo package or charte. (1) The app icon is **U3** (USJ's letters with our car on the taupe road, on a white tile) in every build from B04; R2 is retired. (2) The splash shows **USJ's French colour logo** alone, unaltered, centred on white, in every build from B04; there is no plain-white period. (3) Sign-in (M02) and About (M66b) show USJ's French colour logo as drawn; the console's navy header (C01) uses a white version of the French logo that we make. (4) **The logo files enter the repository.** USJ has no vector files, so we redraw the logo and U3's letters as SVG from the best public images, checked side by side against them; the raster originals stay outside the repository as references. NOTICE states that the USJ name and logo are USJ's trademarks, used with its permission and not covered by the Apache-2.0 licence. (5) The colours stay as measured (navy `#232C69`, taupe `#A49382`), and the charte checklist B-1 … B-6 closes as "no charte exists". (6) E-mail 2 loses question 6 (the icon permission and the logo files): live location is now question 6 and the drop-off points question 7. **Answered the same day:** the approval came from Dr Ibrahim (the student: "approved by dr ibrahim"); its date is not recorded.

- [x] The e-mail is sent (item 4 asks for the brand files).
- [ ] The student has read §2 (as amended Thu 8 Oct 2026, tokens v1.7.1; amended Fri 9 Oct 2026 (S0-60): tokens v1.8; amended Fri 9 Oct 2026 (S0-62): tokens v1.9) and accepts designing on the fallback until USJ answers: ______________ (date)
