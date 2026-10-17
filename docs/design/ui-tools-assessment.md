# The student's UI tools: what each one is and where it fits (Step 0)

| | |
|---|---|
| Status | Claude's analysis, Wed 7 Oct 2026, for the student to confirm. No project file, token, board or package was changed, and no account was created |
| Method | 4 research agents read each tool's official site, docs, pricing, licence, npm and GitHub pages; 4 separate fact-checkers re-checked every claim that would change a decision (124 claims confirmed, 14 corrected, 1 refuted, 10 unverifiable). Corrections are folded in below |
| The list | bklit ui · gsap · spline · unicorn studio · lenis · componentry.dev · motion.dev · ogfolio.com · iconkitchen · inspo.page · pinggy.io · svgl.app |

## 1. The short answer

**None of the 12 runs inside the phone app.** All of them are web tools, design tools or galleries. The Expo SDK 57 app keeps react-native-reanimated (bundled with SDK 57 as 4.5.x), react-native-svg and React Native Paper. The tools help on the other surfaces: the design boards, the app icon check, the admin console, the pitch deck and the demo video.

| Verdict | Tool | Where | Why |
|---|---|---|---|
| **Use now** | **Motion** (motion.dev) | Design boards, demo video | MIT. Shows the motion spec on a board (the sheet opening, the arrow drawing itself, the live car moving) as frames and short clips, before it is built with Reanimated |
| **Use now** | **IconKitchen** (icon.kitchen) | Logo sub-section, as a check | Free, no account. Previews the new mark under the launcher masks and as Android's single-colour themed icon. Never the source of the shipping icons |
| **Use later** | **Bklit UI** (bklit.com) | Admin console charts, section 13 | MIT charts installed through the shadcn registry, which is how the console is built. Compare with shadcn's own charts before choosing |
| Reference only | **Componentry** | The arrow sub-section | Its "Flight Status Card" is a useful structure to study (two endpoints, a line, times). Take the structure, not the airline look |
| Reference only | **svgl** | Pitch "built with" line, if any | Free SVG logos, but every logo is still its owner's trademark. A plain text credits line is the minimal choice |
| Reference only | **GSAP** | Fallback for one video shot | Free but proprietary (Webflow's "Standard No-Charge" licence), breaks the MIT/Apache/BSD rule, no React Native support. Motion does the same jobs |
| Reference only | **Spline** | One deck still or video intro, at most | 3D. No React Native support, closed runtime, watermark on free web exports, video export needs Pro. Glossy 3D is exactly the "looks AI generated" style to avoid |
| Skip | **Unicorn Studio** | — | WebGL shader effects (grain, glow, liquid gradients): the most recognisable "AI startup" look. Proprietary SDK; the free tier is non-commercial and branded |
| Skip | **Lenis** | — | Smooth scroll for websites. MIT and well made, but CoUSJ has no marketing website |
| Skip | **inspo.page** | — | Now redirects to Details' "Inspo": a mostly paid gallery of websites, with no mobile-app, taxi or carpool screens |
| Skip | **OGFolio** | — | A gallery of link-preview images (1200×630), not portfolios. CoUSJ has no public page whose link preview matters |
| Skip | **Pinggy** | — | Public tunnels to localhost. Already covered at $0 by `adb reverse` and the planned Tailscale Funnel; free tunnels put your IP in the URL and show a warning page |

## 2. How the tools map to the section 2 redesign

| Sub-section (S0-49) | Tool help | What does the work |
|---|---|---|
| Logo | IconKitchen previews masks and the monochrome icon | Hand-drawn SVG directions on a board; the existing scripted icon export |
| Icon tiles (navy) | None needed | Tokens and the Icons board |
| Cards (no "≈", seats next to the name) | None needed | The card boards |
| Arrow | Componentry as a structure reference; Motion to show it animating | Hand-drawn SVG variants on a board |
| Onboarding / welcome | Motion can animate the campus pins dropping onto the map for the board | The map lab's real, calmed Beirut map. Spline and Unicorn Studio would recreate the "AI look" |
| Button text size | None needed | Type tokens and the Layout board |

**Missing from the list:** a library of real *mobile app* screens (Mobbin-style, with Uber, Lyft and Bolt flows) would serve the taxi-app inspiration better than inspo.page, which only has websites. Optional; the research brief already covers the patterns.

## 3. Each tool, with the facts that matter

### Motion (motion.dev, formerly Framer Motion): use now
- **What:** animation library for React, plain JavaScript and Vue: springs, gestures, layout and exit animations, timelines, SVG line drawing.
- **Licence and cost:** MIT, free. Motion+ ($399 once) and Motion Studio (an AI editor with an account) are optional extras we don't need.
- **React Native:** no. motion.dev lists only React, JavaScript and Vue. Reanimated stays the app's animation layer.
- **On the boards:** load the plain-JS `animate()` from jsDelivr with the exact version pinned (14.0.0 was released 2 Oct 2026 and versions move almost daily). Use the "hybrid" build: the 2.3 kB mini build has no sequences and no SVG line drawing. Puppeteer sets the animation time to render stills (peek, half, full) or records a 1–2 s clip, using the token timings (300 ms, `cubic-bezier(0.05, 0.7, 0.1, 1)`).
- **Watch:** reduced motion is not automatic. In React, `MotionConfig reducedMotion="user"` must be set and it still lets opacity and colour animate; the plain-JS version has no handling, so pages check `prefers-reduced-motion` themselves. Animate only what explains a change of state.
- **Admin console (optional):** `LazyMotion` + `domAnimation` (about 4.6 + 15 kB) covers exit animations; layout animations need `domMax` (+25 kB). Pass the CSP nonce through `MotionConfig`.

### IconKitchen (icon.kitchen): use now, as a check
- **What:** Roman Nurik's free icon maker, the official successor of Android Asset Studio. Not "AppIconKitchen" (an AI icon site that search engines mix up with it); type icon.kitchen directly.
- **Use:** drop a large PNG of the new mark in as the foreground and look at the circle, squircle and rounded-square masks and the single-colour themed icon. It catches detail outside the 66 dp safe zone or detail that merges into a blob when Android themes it.
- **Don't ship its files:** CoUSJ rebuilds `android/` and `ios/` on every `expo prebuild --clean`, so its native files would be wiped; its iOS PNGs have an alpha channel, which App Store Connect rejects; and it can't make the per-build ribbon variants. The shipping icons stay on our SVG sources and export script through the Expo config keys.
- **Unknowns:** no terms or privacy page found; whether it processes images in the browser is not confirmed. It only ever sees our own mark.

### Bklit UI (bklit.com): use later, in section 13
- **What:** an open-source React chart kit (17 charts: area, bar, funnel, heatmap, ring and others) built on visx and Motion, copied into the project as source through the shadcn registry. `ui.bklit.com` now redirects to bklit.com. The older "bklit" analytics product is archived; this is a different thing.
- **Licence:** charts MIT. "Bklit Studio", the hosted playground, is proprietary; never copy Studio code into the repo.
- **React Native:** no (DOM and SVG through React DOM). The app has no chart need.
- **Fit:** the console's overview and reports, for example rides per day, seats filled, a sign-up funnel, rides by campus and a weekday × hour heatmap, all on fictitious seed data.
- **Watch:** maintained at a moderate pace (no commits between 28 Jul and 17 Sep 2026, no tagged releases), so the code is ours once added. Pinned to a visx prerelease. Reduced motion is handled only in some sub-components. Choose one chart stack, not Bklit and shadcn's Recharts together.

### Componentry (componentry.dev): reference only
- **What:** 53 free, MIT "showpiece" React + Tailwind components (animated text, a magnetic dock, split-flap displays, WebGL backgrounds).
- **Fit:** none in the app (web only) or the minimal console. The **Flight Status Card** is worth studying for the arrow: two endpoints, a progress line, times. Its two GSAP-based components bring GSAP's licence.
- **Watch:** airline clichés (boarding-pass look, dot-matrix codes) would make a ride card look like a flight app.

### svgl (svgl.app): reference only
- **What:** about 670 brand and tech logos as SVGs, with a free API and an official shadcn registry.
- **Licence:** the site's code is MIT; **the logos are not**. Each stays its owner's trademark with its own rules (Expo and Supabase forbid recolouring; Google requires its approved marks; Waze logo use needs written consent; Microsoft says not to alter its logo).
- **Fit:** the app and console deliberately show no third-party logos. For a "built with Expo and Supabase" line in the pitch, take the files from each brand's official kit, unmodified, or simply write the line in text.

### GSAP (gsap.com): reference only
- **Licence:** free for commercial use since the Webflow acquisition, every plugin included, no account. But it is **proprietary**, not open source (Webflow's "Standard No-Charge License"; Webflow can revise or end it). That fails the repo's MIT/Apache/BSD rule.
- **React Native:** no. The only bridge, `gsap-rn`, was last updated in May 2023 and says nothing about the New Architecture.
- **Fit:** none that Motion or CSS can't do. Kept only as a fallback for one demo-video shot that needs a specific plugin.

### Spline (spline.design): reference only
- **What:** a browser and desktop 3D design tool. Version 2 (21 Aug 2026) added WebGPU, an AI agent and an MCP server.
- **Cost:** the free tier watermarks web exports and has no video; video and native exports need Pro ($25–30 a month). The pricing page contradicts itself on which plan includes the native exports, so treat Pro as the minimum. An education discount exists (spline.design/education; amount not stated). Users must be 18 or older.
- **React Native:** not supported. The only routes are a WebView or a custom native module around closed, unlicensed binaries. Neither belongs in a minimal carpool app.
- **Heads-up:** if you install Spline's desktop app for its MCP server, it **writes itself into `~/.claude.json` without asking**. Its terms also let Spline use usage data to train models and forbid using the Spline name or logo without permission.
- **Fit at most:** one matte still for the deck, or a 3–5 s video intro (one Pro month). The flat 2D route with Motion fits the brand better.

### Unicorn Studio (unicorn.studio): skip
- WebGL effects editor (75+ shaders). The SDK is proprietary; the free tier is "personal and non-commercial" and branded, and the licence forbids removing the branding. No React Native route except a WebView. Its MCP is a remote server that can publish to live scenes. Its AI outputs are "not guaranteed to be original".
- Its signature look (grain, glow, liquid gradients) is the style the welcome screen must move away from.

### Lenis (lenis.dev): skip
- MIT smooth scroll for websites, under 5 kB. Browser-only; the app uses native scroll and Reanimated. Useful only if a scroll-driven pitch website is ever built, and even then native scroll is the minimal choice.

### inspo.page: skip
- Since 2026 the domain redirects to Details' "Inspo" (details.so/inspo): screenshots of production websites. Paid plans start at $12 a month billed quarterly. The paid code ("Vault") can't be redistributed, which conflicts with a public Apache-2.0 repo. No mobile-app or transport screens.

### OGFolio (ogfolio.com): skip
- About 900 Open Graph images (the cards shown when a link is shared) plus a free checker. Revisit only if CoUSJ gets a public landing or "join this ride" web page.

### Pinggy (pinggy.io): skip
- Public HTTPS tunnels to a local port. Free tunnels last 60 minutes, get random names, put **your IP address in the URL**, and show visitors a warning page first (which would break the Keycloak/OAuth sign-in redirects and look bad in a demo). Free tunnel domains were flagged for phishing in 2023.
- A public tunnel to Metro serves the whole app source. A public tunnel to the local Supabase stack, which runs on well-known demo secrets, would let anyone mint an admin token. The plan already covers devices with `adb reverse` and staging with Tailscale Funnel at $0.

## 4. Side findings for the specs (not applied)

| Finding | Affects |
|---|---|
| Expo SDK 57 bundles **Reanimated 4.5.x** with react-native-worklets 0.10 and gesture-handler 2.32; npm's latest 4.7.1 needs worklets 0.13 and leaves SDK 57's tested set. Install with `expo install` | 05 §1.3, 07 §5.10 |
| A search summary of the Expo changelog says `expo@57.0.17` moved to RN 0.86.3 to fix a Hermes memory regression in apps using worklets/Reanimated; the spec's pin (≥ 57.0.23) already covers it [unverified] | 01, 05 D1 |
| Reanimated documents reduced-motion defaults for `withTiming`, `withSpring` and the entering, exiting and layout animations, but **not** for its new CSS-style animations. Gate those with `useReducedMotion` until tested on a device | 07 §3.7 |
| Tailscale Funnel is still **beta**, with bandwidth limits that can't be configured: a demo-day risk for staging option (c) | 01 §4 |

## Sources (main ones)

- Motion: https://motion.dev · https://registry.npmjs.org/motion/latest · Reanimated: https://docs.swmansion.com/react-native-reanimated/
- IconKitchen: https://icon.kitchen · https://roman.nurik.net/projects/ · Expo app icons: https://docs.expo.dev/develop/user-interface/splash-screen-and-app-icon/
- Bklit UI: https://bklit.com · https://github.com/bklit/bklit-ui (LICENSE, README, commits)
- Componentry: https://componentry.dev · https://github.com/harshjdhv/componentry
- svgl: https://svgl.app · https://svgl.app/docs/shadcn-ui
- GSAP: https://gsap.com/pricing · https://gsap.com/standard-license
- Lenis: https://lenis.dev · https://github.com/darkroomengineering/lenis
- Spline: https://spline.design/pricing · https://spline.design/education · https://docs.spline.design
- Unicorn Studio: https://www.unicorn.studio · https://www.unicorn.studio/docs/mcp/
- inspo.page: https://www.details.so/inspo (redirect observed 7 Oct 2026)
- OGFolio: https://ogfolio.com
- Pinggy: https://pinggy.io · https://pinggy.io/docs/http_tunnels/screening/ · https://pinggy.io/blog/fixed_deceptive_website_warning · Tailscale Funnel: https://tailscale.com/kb/1223/funnel
