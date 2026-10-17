# Inspiration from ride, taxi and carpool apps (Step 0, design review)

| | |
|---|---|
| Status | Draft for the student's section-by-section approval, Tue 6 Oct 2026. Research synthesis only: no project file, token or board was changed |
| Rule | **Patterns only, no trade dress.** We learn structures (what goes where, in what order, in what words) and never copy a company's logo, car art, colours, mascots, map style or distinctive layouts |
| Evidence | Every claim carries a source number from §Sources. **[unverified]** marks anything read from a search snippet only. All example data (names, cars, times) is fictitious |
| Order | One topic per board, approved alone, in the order of §Questions. The UI tools the student is preparing slot in at the board stage, after a direction is approved |

## 0. The student's remarks, mapped

| Remark | Answer or topic |
|---|---|
| "Is the font the default iPhone one?" | Yes for every working text: SF Pro on iOS, Roboto on Android (UI-3, S0-40). Inter ExtraBold 800 is embedded for brand moments only: wordmark, splash, welcome headline, empty-state headlines [33]. *Superseded by S0-57, Thu 8 Oct 2026: the splash shows only USJ's full logo, so no brand font on it.* *And by S0-59, Fri 9 Oct 2026: empty states have no headline any more (an icon tile and one line), so no brand font on them either.* |
| "Instead of the teal, the usual USJ blue" | Topic 6 (icons). The primary button is already navy since tokens v1.4; teal is kept for one meaning: good news, links and "you" on the map [33] |
| "Remove the ≈" · "move the 2 left badge next to the name" | Topic 2. *S0-58, Thu 8 Oct 2026, put the seats chip right after the name; superseded by S0-63, Fri 9 Oct 2026: the chip now sits at the end of the driver row, before the chevron (see §2).* |
| "Another arrow design" | Topic 1 |
| "The onboarding looks AI generated" | Topic 3 |
| "Change the logo: a car with a diploma, or the USJ logo" | Topic 4 |
| "Accept / Publish text too small" | Topic 5 |

## 1. Origin → destination (the arrow)

**What the well-made apps do**
- BlaBlaCar Daily (commuter carpool): schedule rows are time-first with a typographic arrow between two short words, "17:00 · Travail → Domicile"; a recurring trip uses "↔". As soon as each stop has its own time the layout becomes a vertical stack: times in a left column, places to the right, ring markers joined by a vertical line, no arrow [1].
- BlaBlaCar long-distance cards: departure time · duration · place / arrival time · place, no glyph at all [2].
- Uber: pickup and destination are two stacked rows with small markers; its circle–line–square trio means "a person leaves a point and arrives at a place" [3, 4]. Lyft labels the inputs with the words "start" and "end" [5]; inDrive with "From" and "To" [6].
- Transit 6.0 sets the one number that matters (the departure) big in its own card [7]. Apple Wallet boarding passes put origin and destination on one line separated by a transit icon, not an arrow [8].
- Apple HIG: an arrow that shows forward motion must mirror in Arabic; SF Symbols weight-match the text beside them; keep row text succinct [9, 10, 11].

**Pattern we take:** direction by reading order and words; the time first, in a tabular column; a one-liner where both places are short, a vertical stack where each stop has its own time; metadata at the trailing edge; the → character never beside ExtraBold digits (hairline stroke, screen readers may skip it, it must mirror in RTL).

**Trade dress we do not:** Uber's black circle–line–square markers; BlaBlaCar's blue cards and GT Eesti; Transit's Puffin typeface and neon ETA cards.

**Proposals** (card inner width ≈ 296 dp at 360 dp)

| # | Design | Spec | Cost |
|---|---|---|---|
| 1 ★ | **Words, not glyph** (M23 rows, M11 next-trip card) | `07:30` in `tripTime` (tabular) · "to CST Mar Roukoz" in `cardTitle`, maxLines 1, ellipsis · "by 07:55" in `secondary` weight, teal ink (good news), nowrap, trailing. ≈ 274 dp for the common names; "CIS Innovation & Sport" truncates to "CIS Innovation &…" and the code survives. Screen readers get a sentence; Arabic reorders the words, nothing to mirror | none |
| 2 | Icon arrow (only if an arrow is wanted anyway) | MDI `arrow-right` / SF `arrow.right`, 16–18 dp, `onSurfaceVariant`, baseline-aligned, auto-mirrored, accessible name "to"; never the → character | none |
| 3 | **Vertical stack** (M26 trip detail, M36 trip day, M29 request) | 64 dp time column ("07:30" / "by 07:55"), 20 dp marker column (10 dp teal ring = my pickup, navy campus teardrop at the bottom, 2 dp navy line = the route colour), text column ("Pickup 07:41" / campus). Row ≈ 56 dp; exactly what the map draws | one component |
| 4 | Time tile (Home card) | 56 × 56 dp tile with "07:30" over "leaves", headline campus, supporting "Arrives by 07:55" in teal; the verbs carry the direction | `List.Item` only |

**Recommended: 1 for rows, 3 for detail screens.** It is the smallest change from today's line, it fixes all three liabilities, and it keeps one convention per surface (rows = one line, detail = stack). Never mix the two on one screen.

## 2. Card density (no ≈, seats beside the name)

*Decided Thu 8 Oct 2026 (S0-58), amended Fri 9 Oct 2026 (S0-63); the research below is kept as written.* S0-58 took "≈" and "+4 min" off the passenger's card and kept the seats count in the driver row as a chip, "2 left" in teal wash, right after the name (design index S0-58; 07 §5.5). S0-63 moved that chip, its look unchanged (teal wash, the seat-passenger icon, 24 dp high), to a fixed place at the end of the driver row: 12 dp before the chevron, under "by 07:55", the same place on every card, because Material 3 says "Don't vary the position of elements within a list" and gives trailing text to a count or a price [19]. The name block takes the rest of the row and wraps to two lines when it must, then ends with an ellipsis, with the full name in the accessibility label (07 §3.3), the Verified check staying with the last word; the reading order stays name, Verified, seats. The board: `S3-CardDetails`. *Amended Sat 10 Oct 2026 (S0-64):* the card's first line no longer ends in "by 07:55": the time stands under a small "Arrives by" label (the caption role, in the secondary grey, right-aligned), the number still the driver's promise, and the seats chip keeps its place at the end of the driver row (design index S0-64; 07 §5.5). The board: `S3-CardArrival`. *Amended Sat 10 Oct 2026 (S0-65):* the word "pickup" no longer follows the range either: the first line is two rows, the labels "Pickup" at the start and "Arrives by" at the end on one line (both in the caption role and the secondary grey), and the range and the promise's time under them on one baseline, so the space under the card's top edge is the same on both sides (design index S0-65; 07 §5.5). The board: `S3-ArrivalFit`.

**What the well-made apps do**
- BlaBlaCar's card: time · duration · place · time · place · price · avatar + first name + one-decimal rating · an "Instant Booking" label right after the name cluster; ranking tags ("Earliest") sit above the card; no seat count on the card; plain times, no ≈ [2].
- Poparide: name · "5.0 · 4 driven" (or "No ratings, yet") · route · "Leaving … at 8:30pm" · car as "Make Model Colour" · price · "3 seats left" as the last line [12]. Hitch: "2 seats left" only on shared rows [13].
- Uber option rows show price, an "estimated time of arrival" and a "Faster" badge; the hedge lives in words ("ETA times are estimates"), never in a symbol; the plate appears only at pickup [14]. Lyft's VoiceOver script reads "name, the number of seats in the car, an estimated price, and an estimated time of arrival" [15]. Google Maps: "1 hr 6 min", "4:12 PM—6:24 PM", no ≈ or ~ [16].
- Microsoft: "~ Don't use in place of about or approximately"; "+ Don't use to replace words like and, over, or plus"; screen readers skip some symbols [17]. Google: write "approximately", never "approx." [18].
- Material 3 lists: label + 1–3 lines of supporting text + trailing text "such as a price, count, or other details"; a badge holds at most four characters and sits at the trailing edge when it follows text [19]. Waze Carpool and BlaBlaCar express detour by ranking or a proximity cue, not minutes [20].

**Pattern we take:** one time anchor per row; estimates as plain numbers, the hedge in words on the detail screen; person cluster = avatar, full name, verified mark, trip count; the status label right after the name cluster; seats in words as a trailing label; car = colour + make + model; the plate after acceptance; the name is never clamped.

**Trade dress we do not:** BlaBlaCar's lightning "Instant Booking" glyph and blue card; Uber's "Faster" pill; Poparide or Hitch copy verbatim.

**Proposals**
1. **Drop "≈" and "+4 min".** Write "Pickup 07:41"; the hedge moves to M26 and to the M18 time-promise copy ("Pickup times are estimates"); the row's accessibility label says "estimated pickup 07:41". "+4 min" is the driver's cost: "4 min detour" on M28 only, nothing on the passenger row [14, 17, 20].
2. **"2 left" becomes a label beside the name:** "2 seats left" in the `chip` role (Caption 1 emphasized 12/16 on iOS, `labelMedium` 12/16 on Android), an outlined pill right after "Karim Haddad ✓". Six characters is past the four-character badge limit, so it is a label, not a badge; the slot stays reserved when empty so rows never jump; neutral colour, teal text only at one seat, never colour alone [19, 53].
3. ★ **Layout A, time-anchored** (M23, ≈ 92 dp). Sticky header "To CST Mar Roukoz · Tue 7 Oct" (the search already fixed the campus). Line 1: `07:41` in `tripTime` + "pickup" in `secondary`; trailing "by 07:55" in teal. Line 2: 32 dp avatar · "Karim Haddad" ✓ · [2 seats left]; trailing "12 trips" or "New driver". Line 3: "Grey Kia Picanto" in `secondary`; trailing "26 min". Three facts the passenger decides on: when I am picked up, when I arrive, who drives. The driver's own 07:30 goes to M26.
4. **Layout B, person-led** (M28 Find passengers, ≈ 72 dp). 40 dp avatar spanning two lines. Line 1: name ✓ [2 seats]; trailing `07:41`. Line 2: "4 min detour · Mar Roukoz"; trailing "by 07:55". Time, name and label keep the same x-position on every row [19].

**Recommended: 1 + 2 + A on M23, B on M28.** The number the passenger scans sits in the headline position, the name never truncates, and one glance gives pickup, arrival and driver.

## 3. Welcome visual (replace the illustration)

*Decided Fri 9 Oct 2026 (S0-59); the research below is kept as written.* The student chose direction A, the real map of the campuses, and of three drawn layouts the full-screen one (W2): the map of the Beirut campuses fills M02 under a white bottom sheet, instead of A's map above a solid navy panel. The map is a still picture rendered by `tools/map-lab` (job `welcome-full`) and bundled in the app. The sheet shows USJ's French colour logo, the headline, the members line, the sign-in button, the helper and the links; there is no CoUSJ wordmark and no endorsement lockup on M02. The hill-road illustration is retired (its files are kept for the record) and the app has no illustrations at all: the first-run screens M05–M07 keep their headline without art, and empty states show an icon tile and one line. The specs: 05 M02, 07 §2.2, §5.11 and §12.4; the board: `S2-Welcome`.

**What the well-made apps do**
- Uber's first screen asks for one thing, a phone number; no illustration is described [21, 22]. Lyft: phone or Apple, SMS code, terms; after sign-in, the live map with "Where are you going?" [23].
- Citymapper: a solid-green splash with the logo, one welcome with "Start", then the real map; its per-city welcomes use a place-specific illustration (surfing for Sydney) [24]. Transit: one sentence on why it needs your location, one big Continue, no tutorial [25]. Moovit: at most three benefits, then the notification pre-prompt [26].
- BlaBlaCar, Feb 2026, retired its illustrated characters for imagery that is "more human, vibrant, and emotional" [27].
- Apple HIG: the launch screen is "not an opportunity for artistic expression"; branding "defers to content"; the logo never sits over a photo, a map or a gradient; onboarding is "fast, fun, and optional" [28]. NN/g: avoid app onboarding whenever possible; card tutorials "didn't improve task performance" [29]. Material: "show the user benefit first", at most three benefits, quickstart when the patterns are familiar [30].
- Why the hill-road reads as AI or stock: placeless scenery, stock props (a sun with a halo, pill clouds, zig-zag mountains, a winding dashed road, generic towers, floating pins), uniform visual weight, no named style: the Corporate-Memphis traits critics have called "interchangeable" and "lazy and safe" since 2021, plus the 2026 AI-slop tells (centred hero, three cards, gradient blobs) [31, 32]. The project's own §12.4 asks for that look ("generic shapes", "soft shapes"), so the spec causes the complaint [33].

**Pattern we take:** a logo-only splash in one flat colour; a welcome that does one job, the next action ("Sign in with your USJ account"); art anchored to a real place or to the brand's own geometry; no benefit carousel; at most one sentence of why.

**Trade dress we do not:** Citymapper's green and city mascots, Moovit's orange pin, Uber Move, Lyft pink, BlaBlaCar's quotation-mark symbol, any map provider's house style.

| # | Direction | What it is | Cost · needs |
|---|---|---|---|
| A ★ | **Your campuses, for real** | The calmed OpenFreeMap style-D render of Beirut fills the top 55–60 % of M02 with the navy campus pins (CSM/CSH/CIS, CFDSS Huvelin, CST Mar Roukoz); headline, the "Only USJ members" line, the sign-in button and the endorsement lockup on a solid navy panel below, never over the map | ≈ half a day: one `render.mjs` job per region at @2x/@3x as WebP under 300 KB, attribution plate visible, legibility checked at 390 px · default region (Beirut), a 9-campus variant, acceptance that grey-blue reads "calm" |
| B | Converge, large | The mark's geometry across a navy screen: two routes rising into the campus square, two or three flat token colours, no gradient, no figures | 1–2 h of hand SVG · waits on topic 4 |
| C | Type and the real USJ logo | Navy screen, wordmark, headline in Inter ExtraBold 36/44, the USJ-members line, one button, the full white USJ logo ≥ 120 dp with 25 % clear space | a copy pass · USJ's B-3/B-4 answers (due Fri 16 Oct); the fallback if A fails the legibility check |
| D | Spec amendment (any option) | Retire `hero-commute.svg` and `hero-strip.svg` from M02 and M05–M07 (deck only); §12.4 drops "generic shapes" and "soft shapes", forbids the stock props and gradients, takes AI image generation off the welcome; images marked decorative; hallway test at D10 ("Where is this?", "person or generated?") | an hour |

**Recommended: A, with D in the same PR and C drawn as the fallback board.** It is the product (Home is map-first, S0-31), it is unmistakably Beirut, it follows "calm screens, colourful map", it is continuous with the first working screen as the HIG asks, and Transit, Citymapper and Lyft all open on the map [24, 25, 28, 33].

## 4. Logo mark (four directions)

**What the well-made apps do**
- Uber (2018): a wordmark, no symbol; the brief was "invest in a wordmark, not a symbol"; safety blue sparingly [34]. Lyft: a lowercase wordmark; the pink moustache was an object on cars, never the app mark [35]. Bolt: green tile, white wordmark [36]. inDrive: a letter monogram that "reads as a single symbol" [37].
- BlaBlaCar: the two b's drawn as speech marks, "two people in a car, a departure and arrival point" [38]. Scoop: two linked loops; Hitch: a thumb gesture [39]. Careem: a wink; Waze: a speech-bubble character on wheels, and Waze Carpool paired two of them [40].
- University of Stuttgart's carpool: a friendly car with three passengers, the car as a social container [41].
- A car wearing a mortarboard is the driving-school stock-vector trope (Adobe Stock "Vector Red Car with Square Academic Cap", PresenterMedia "Drivers Ed Graduation"); no campus app using it was found [42, unverified keywords].
- USJ's logo pages publish the PNG and its symbolism but no usage rules; the charte is password-protected [43]. Utrecht forbids its logo "in app icons … without permission"; Salus forbids any use that "could state or imply an endorsement" without written permission [44]. Apple 5.2.1 and Google Play's impersonation policy: no third-party trademark in your icon without permission [45].
- HIG app icons: "a minimal number of shapes", "text only when it's essential", no thin strokes, the same core in default, dark and tinted [46].

**Pattern we take:** ride brands carry the idea in letterforms or in two joined shapes (two people, two points), never in a drawn car; where a car appears it is friendly and full of people; the university's mark endorses from outside the app's own symbol.

**Trade dress we do not:** Uber's wordmark, Lyft's pink and ligature, BlaBlaCar's quotation marks, Waze's character, Careem's wink, Hitch's thumb, Scoop's loops.

| # | Direction | Drawing (flat, navy tile, two or three token colours, our own SVG) | Says | Risk |
|---|---|---|---|---|
| A ★ | **Road to campus** (Converge v2) | One sky `#03D2FC` route stroke rises from a small ring (you) into the navy campus teardrop with the mortarboard glyph: the same campus marker the map draws on every screen, so icon, splash and Home map speak one language | "to campus" + "a ride", no car, no USJ trademark; three shapes, survives 29 px | could read "just a map pin": test at 29, 40, 60 and 1024 px |
| B | "Co" monogram | The two letters as one shape (the o as the ring or pin); wordmark-first like Uber, Lyft, Bolt, inDrive | cheapest, most legible small | says neither "USJ" nor "ride" alone |
| C | Two riders | Two overlapping rounded forms (two seats or heads) in sky and teal on navy: the sharing idea of BlaBlaCar and Scoop drawn as seats, not quotes or loops | warm, human | closest to existing marks |
| D | Endorsed wordmark only | No symbol: "CoUSJ" wordmark + "For the USJ community" + the official USJ logo in the lockup; the icon is the wordmark's "Co" on navy | lowest risk | least personality |

**Rejected:** a car with a mortarboard (driving-school cliché, stock-vector territory, and a car in the icon reads "taxi") [42]; the USJ banyan square or the "USJ" letters as our icon (needs USJ's written answer to B-5; App Store 5.2.1 and Play impersonation risk until then) [43, 44, 45]. The official USJ logo stays where §2.2 already puts it: the endorsement lockup on the splash, M02 and About [33]. *Superseded by S0-57, Thu 8 Oct 2026: the splash shows USJ's full logo alone, unaltered, on white (no CoUSJ, no car).* *And by S0-59, Fri 9 Oct 2026: M02 shows USJ's full logo on a white sheet with no CoUSJ wordmark and no lockup; the stacked lockup stays on About (M66b).*

**Recommended: A, with B as the fallback.** It answers "USJ" and "ride" in one owned shape, needs no permission, keeps the Converge assets' continuity (splash mark, adaptive icon) and matches the map's campus marker; B replaces it only if A reads as a generic pin at 29 px.

## 5. Button label size

*Decided Fri 9 Oct 2026 (S0-60); the research below is kept as written.* Of four options drawn at a phone's true width (today 14; B1 the bottom bar only at 16; B2 16 on every button; B3 16, and 18 at the bottom), the student chose B3: on Android every 48 dp button label takes the `button` role, now `titleMedium` 16/24 500, and the one `ActionBar` button at 56 dp ("Publish trip", "Request seat") the new `buttonLarge` role, 18/24 500, Uber's large size [4], set by hand because 18 is no Material size; text buttons and segmented buttons keep `labelLarge` 14/20 500 (the new `buttonText` role); chips and tabs keep their roles; the iPhone is unchanged, Headline 17/22 Semibold on every button. Heights stay 48 and 56 dp, as minimums: a label that does not fit wraps to two lines and the button grows, never cut. So `md` grows too (proposal 1 kept it at 14), and the 18 of proposal 2 is Android's only. The specs: 07 §3.3, §5.1 and §11; tokens v1.8; the board: `S2-Buttons`.

**What the well-made apps do**
- Uber's design system (teardown): default button label 16 px / 500, large button 18 px / 500 [4].
- Apple: the default text size is 17 pt (minimum 11); Headline is 17 Semibold; "use style, not size" to mark the preferred option among siblings; one or two prominent buttons per view; a 44 × 44 pt hit region [10, 47].
- Material 3: the button label is `labelLarge` 14/20 500, the smallest label of this set [48, 49]; Compose's expressive sizes map the medium button (56 dp container, 24 dp icon) to `titleMedium` 16/24 and the large one to `headlineSmall` 24 [50].
- CoUSJ today: the `button` role is Headline 17/22 600 on iOS and `labelLarge` 14/20 500 on Android; sizes `md` 48 dp and `lg` 56 dp full width in the `ActionBar` [33].

**Pattern we take:** the one primary action gets the bigger container and the next step on the platform's own scale; everything else stays at the platform default; the preferred option is marked by style, not by a different size among siblings.

**Trade dress we do not:** Uber Move, pure-black pills, Lyft's pink buttons.

**Proposals**
1. ★ **`lg` gets its own text role:** Android `titleMedium` 16/24 500 (the Compose medium-button mapping, a role we already use for card titles), iOS stays Headline 17/22 Semibold (already the platform default, and the limit before a button stops looking native); `md` keeps 14 sp / 17 pt. Only "Accept", "Publish trip" and "Request seat" in the `ActionBar` grow; sibling buttons on one row stay equal in size [47, 48, 50].
2. 18 pt/sp for the `ActionBar` button (Uber's "large"): bolder, but 18 Semibold is no iOS text style, so Dynamic Type must be hand-mapped; keep as the second step if 16/17 still reads small on a device [4].
3. Everything to 16 sp: breaks Material density in dialogs, chips and segmented buttons; not recommended.
4. **Check the viewing scale first:** a 360 dp board on a laptop shows 14 sp at about 10 px; judge on a phone (Expo Go) or at 2× before touching tokens.

**Recommended: 1, after 4.** It uses roles we already have, both platforms' own scales, no new font sizes, and keeps the HIG rule that siblings share a size.

## 6. Icon colour

**What the well-made apps do**
- Uber: black and white with one "safety blue" accent used sparingly [34]. BlaBlaCar: one blue, sober [27]. The ride-hailing profile in our design data: "Brand primary + map neutral + status indicator colors" [53].
- Material 3: navigation-bar icons are `colorOnSurfaceVariant` when inactive and `colorOnSecondaryContainer` when active on a `colorSecondaryContainer` indicator, 24 dp; a button's icon takes the button's content colour (`colorOnPrimary` on filled, `colorOnSurface` on outlined and text buttons) [49, 51].
- Apple: "Avoid using the same color to mean different things": a brand colour that marks interactivity must not also stylise non-interactive text; prefer a monochrome tab bar and toolbar when the content is colourful; put colour on a prominent button's background rather than on symbols; SF Symbols render monochrome by default; never colour alone [9, 52].
- CoUSJ §4 already says: icons `onSurfaceVariant` by default; teal only for good news (the Verified ✓, `status.ok`) and "you" on the map; status colours inside chips. On the Icons board the counts are navy 27, grey 38, teal 10 (all "you" markers and the Verified check) [33, 54].

**Pattern we take:** icons are neutral grey; the brand colour appears on the selected or active state and on the one filled button; one accent means one thing; shape and glyph carry the meaning, colour backs it up.

**Trade dress we do not:** Uber's black-on-white system, Careem green, Bolt green, Lyft pink.

**Proposals**
1. ★ **Navy for state, grey for the rest, teal for "you":** default icons stay `onSurfaceVariant` `#46464F`; active or selected icons (tab bar, selected segment, chosen campus) take navy as `onSecondaryContainer` `#111A55` on the `#DFE0FF` indicator (12.47:1); icon tiles on cards move from the teal wash to the navy tint `#DFE0FF` with navy `#232C69` glyphs (9.93:1, a measured pair); teal stays only on the Verified check, `status.ok`, my pickup pin and the detour preview. This is the "usual USJ blue" the student asked for, without losing the one meaning teal has [33, 51, 52].
2. All icons navy: brand-heavy; navy would then mean "icon", "title", "button" and "route" at once, which the HIG colour rule warns against, and selected versus unselected loses its signal [52].
3. Icons teal (the current board feel): teal would mean action, good news and decoration at once; rejected for the same reason.

**Recommended: 1.** It is consistent with tokens v1.4 (navy primary), the HIG and Material state rules and the measured contrast pairs, and it answers the request directly.

*Fri 9 Oct 2026 (design index S0-62, the tab bar and the top bars); the research above is kept as written.* The tab bar follows proposal 1 on Android (inactive outline icons and labels `#46464F`, the active filled icon `#111A55` on the 64 × 32 `#DFE0FF` indicator); on the iPhone the iOS 26 glass tab bar tints the active tab navy, and the bar buttons (the bell, back) stay monochrome in the label colour, as Apple advises above. The count badges are red (`error` `#BA1A1A`, white numbers), a meaning of their own, not the navy state.

## Questions for the student (one per topic; the recommended default in bold)

| # | Question | Default |
|---|---|---|
| 1 | Rows read "07:30 to CST Mar Roukoz by 07:55" (words) and detail screens use the vertical stack, or do you want an icon arrow kept? | **Words on rows, stack on M26/M36; no arrow** |
| 2 | Layout A on M23 with "2 seats left" after the name, no ≈, no "+4 min" (detour only on M28)? | **Yes** · *answered Thu 8 Oct 2026 (S0-58), the seats chip's place amended Fri 9 Oct 2026 (S0-63): it ends the driver row, see §2* |
| 3 | Welcome: the Beirut map hero (A) first, with type + the USJ logo (C) drawn as the fallback, and the hill-road retired? | **A, C as fallback, D amended** · *answered Fri 9 Oct 2026 (S0-59), see §3* |
| 4 | Logo: explore "Road to campus" (A) and the "Co" monogram (B) on the Brand board; drop the car-with-diploma and the USJ logo as our icon? | **A, B as fallback** |
| 5 | Buttons: `lg` label 16 sp Android / 17 pt iOS, `md` unchanged, judged on a phone first? | **Yes** · *answered Fri 9 Oct 2026 (S0-60), see §5* |
| 6 | Icons: grey by default, navy for active/selected and icon tiles, teal only for "you" and good news? | **Yes** |

## Sources

Local paths are on this machine; web pages were fetched on Tue 6 Oct 2026 unless marked [unverified].

1. BlaBlaCar Daily presentation (EPFL, June 2026): https://www.epfl.ch/campus/mobility/wp-content/uploads/2026/06/Prsentation-app-EN.pdf
2. BlaBlaCar route page: https://www.blablacar.co.uk/carpool/routes/valencia/barcelona
3. Uber brand system (DesignCompass): https://designcompass.org/en/2024/01/30/uber-brand-system/
4. Uber design-system teardown (request form, buttons 16/18 px): https://getdesign.md/design-md/uber/preview
5. Lyft iOS critique, "start" / "end": https://ixd.prattsi.org/2019/02/design-critique-lyft-ios-app/
6. inDrive Lebanon, "From" / "To": https://indrive.com/en-lb/city-rides
7. Transit 6.0 ETA cards: https://alternativeto.net/news/2025/8/transit-6-0-launches-with-new-typeface-refreshed-design-neon-dark-mode-and-new-eta-cards
8. Apple Wallet pass design (transit icon between origin and destination): https://developer.apple.com/library/archive/documentation/UserExperience/Conceptual/PassKit_PG/Creating.html
9. Apple HIG, SF Symbols and Right to left: C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/sf-symbols.md, right-to-left.md
10. Apple HIG, Typography (17 pt default, 11 pt minimum, the Large table): C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/typography.md
11. Apple HIG, Lists and tables: C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/lists-and-tables.md
12. Poparide listing: https://www.poparide.com/en-us/travel/from/houston-tx
13. Hitch lane page: https://www.hitch.com/lanes/dallas-to-austin
14. Uber Help, vehicle options / ETAs / identify your driver: https://help.uber.com/h/53d5ef29-0fa5-4252-a48c-43ff244ce6ce · https://help.uber.com/riders/article/how-do-etas-work?nodeId=6a4dbe13-0a86-4d11-a0ab-cc88f8171fb8 · https://help.uber.com/h/02746faf-1bc6-4d3f-8ba2-ab35f36d7191
15. Lyft Help, VoiceOver ride request: https://help.lyft.com/hc/en-us/all/articles/360047353153-Using-VoiceOver-in-iOS-to-request-a-ride
16. Google Maps directions Beirut–Byblos: https://www.google.com/maps/dir/Beirut/Byblos?hl=en
17. Microsoft Writing Style Guide, special characters: https://learn.microsoft.com/en-us/style-guide/a-z-word-list-term-collections/term-collections/special-characters
18. Google developer style guide, abbreviations and dashes: https://developers.google.com/style/abbreviations · https://developers.google.com/style/dashes
19. Material 3 lists and badges guidelines: https://m3.material.io/components/lists/guidelines · https://m3.material.io/components/badges/guidelines
20. Waze Carpool (TechCrunch 2018) and BlaBlaCar detour cue: https://techcrunch.com/2018/03/05/waze-carpools-new-app-lets-riders-get-more-choosy-about-their-drivers/ · https://blog.blablacar.fr/nouveautes/vous-ne-perdrez-plus-de-temps-a-faire-de-longs-detours/
21. Uber engineering, mobile onboarding: https://www.uber.com/gb/en/blog/mobile-onboarding/
22. Uber iOS critique 2020: https://ixd.prattsi.org/2020/02/design-critique-uber-ios-app-2/
23. Lyft sign-up flow and 2023 critique: https://lazyweb.com/flow/lyft/sign-up · https://ixd.prattsi.org/2023/09/design-critique-lyft/
24. Citymapper first screens: https://screensdesign.com/apps/citymapper-all-live-transit
25. Transit critique 2026: https://ixd.prattsi.org/2026/02/design-critique-transit/
26. Moovit first screens: https://screensdesign.com/apps/moovit-bus-transit-tracker/
27. BlaBlaCar identity 2026: https://newsroom.blablacar.com/?p=6466 · https://iphonesoft.fr/2026/02/17/blablacar-offre-nouvelle-interface-true-blue-ios
28. Apple HIG, Launching / Branding / Onboarding: C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/launching.md, branding.md, onboarding.md
29. Nielsen Norman Group, mobile-app onboarding: https://www.nngroup.com/articles/mobile-app-onboarding/
30. Material Design, onboarding: https://m1.material.io/growth-communications/onboarding.html
31. Corporate Memphis: https://notes.jim-nielsen.com/n/2021-05-28-1225/ · https://www.obieg.pl/en/314-corporate-memphis-a-visual-guide-for-the-global-individual
32. AI-slop tells: https://www.925studios.co/blog/ai-slop-design-tells · https://www.superdesign.dev/blog/why-ai-design-looks-generic · https://cdn.jsdelivr.net/npm/pixelslop@0.3.8/dist/skill/resources/ai-slop-patterns.md · https://mikareyes.com/ai/how-to-fix-ai-looking-graphic-design-and-posters
33. Project files: C:/Users/christopheryazigi/Desktop/USJ-Covoiturage/design/07-ui-design-system.md (§2.2, §3.3, §4, §5.1, §7.3, §12.4), ui-design/docs/design/brand-inputs.md, screen-inventory.md, ui-design/design/brand/illustrations/hero-commute.svg, ui-design/design/tools/map-lab/render.mjs
34. Uber 2018 identity: https://www.dezeen.com/2018/09/14/uber-rebrand-wolff-olins-black-white-wordmark-logo-typography/ · https://www.wolffolins.com/case-study/uber
35. Lyft logo history: https://1000logos.net/lyft-logo/
36. Bolt: https://apps.apple.com/us/app/bolt-request-a-ride/id675033630 · https://news.err.ee/917419/taxify-announces-rebrand-as-bolt
37. inDrive identity: https://logos-world.net/indrive-unveils-new-logo-and-brand-identity/
38. BlaBlaCar 2018 identity: https://newsroom.blablacar.com/news/new-search-logo-visual-identity
39. Scoop and Hitch App Store icons: https://apps.apple.com/us/app/scoop-carpooling-commuting/id997978145 · https://apps.apple.com/us/app/hitch-city-to-city-rideshare/id1439159518
40. Careem wink and Waze character: https://www.arabaddigital.com/en/article/437-careem-revamps-its-image · https://www.pentagram.com/work/waze/story
41. Stuttgart fährt mit: https://www.beschaeftigte.uni-stuttgart.de/en/news/Stuttgart-faehrt-mit-Carpooling-to-the-university
42. Car + mortarboard stock art [unverified: search listings only]: https://stock.adobe.com/tm/images/vector-red-car-with-square-academic-cap/223573612 · https://www.presentermedia.com/powerpoint-clipart/drivers-ed-graduation-pid-29459
43. USJ logo pages: https://www.usj.edu.lb/universite/logo.php?lang=2 · https://www.usj.edu.lb/fr/universite/logo
44. University logo policies: https://www.uu.nl/en/organisation/corporate-identity/guidelines-for-logo-use-in-software-and-apps-on-products-start-ups-and-spin-offs · http://www.salus.edu/_files/pdf/Use-of-University-Trademarks-Logos.pdf
45. App Store Review Guidelines 4.1 / 5.2.1 and Google Play impersonation: https://developer.apple.com/app-store/review/guidelines/ · https://support.google.com/googleplay/android-developer/answer/9888374
46. Apple HIG, App icons: C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/app-icons.md
47. Apple HIG, Buttons: C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/buttons.md
48. Material 3 type scale (Flutter TextTheme: labelLarge 14/20, titleMedium 16/24, "button is labelLarge"): https://api.flutter.dev/flutter/material/TextTheme-class.html
49. Material Components Android, common buttons (label `textAppearanceLabelLarge`, icon colours): https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/CommonButton.md
50. AndroidX Compose Material 3 sources (`textStyleFor`: medium → titleMedium; `ButtonMediumTokens.ContainerHeight` 56 dp, `IconSize` 24 dp): https://raw.githubusercontent.com/androidx/androidx/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/Button.kt · …/tokens/ButtonMediumTokens.kt
51. Material Components Android, navigation bar colours: https://raw.githubusercontent.com/material-components/material-components-android/master/docs/components/BottomNavigation.md
52. Apple HIG, Color / Tab bars / Toolbars: C:/Users/christopheryazigi/.claude/skills/apple-design/references/hig/color.md, tab-bars.md, toolbars.md
53. ui-ux-pro-max data: C:/Users/christopheryazigi/.claude/skills/ui-ux-pro-max/data/products.csv (row 96), ux-guidelines.csv (rows 22, 37, 40, 114, 116), references/pro-rules.md
54. Canvas boards: C:/Users/christopheryazigi/Desktop/USJ-Covoiturage/ui-design/design/canvas-src/Foundations-Icons.src.html, S2-Map.src.html (colour counts by grep, Tue 6 Oct 2026)
