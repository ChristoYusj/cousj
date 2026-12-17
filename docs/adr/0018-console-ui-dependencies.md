# ADR 0018: the console's UI dependencies, shadcn/ui on Radix and TanStack Query (B18b)

- **Status:** accepted, Tue 15 Dec 2026 (Claude; the hand-over of Tue 15 Dec 2026 approved shadcn/Radix/lucide
  and supabase-js for the console, and leaves any other free open-source library to Claude on the same terms)
- **Step:** B18b (local console setup), part 2: the shared components of 06 §8.2 and the start-up config read
- **Design:** 06 AC-1, AC-6, §3.1, §8.2; 09 §2.3, §2.6

## Context

06 §3.1 names shadcn/ui (Radix primitives with Tailwind CSS) for the console's components, TanStack Query v5
for server state and lucide-react for icons; B18a shipped the scaffold without them. B18b part 2 needs the
dialog, the sheet and the toasts of 06 §8.2, and the read of `get_public_config()` through
`@cousj/api-client` (supabase-js, already in the workspace through that package).

## Decision

| Package (in `apps/console`, `dependencies`) | Version (locked) | Used for                                                               | Licence    | Cost |
| ------------------------------------------- | ---------------- | ---------------------------------------------------------------------- | ---------- | ---- |
| `@radix-ui/react-dialog`                    | 1.3.4            | `Dialog`, `ReasonDialog`, `DetailSheet` (focus trap, Esc, focus back)  | MIT        | $0   |
| `@radix-ui/react-toast`                     | 1.3.4            | `Toaster` (06 §3.1: sonner is banned, it injects a stylesheet)         | MIT        | $0   |
| `@tanstack/react-query`                     | 5.108.7          | server state; no persistence plugin (R-5)                              | MIT        | $0   |
| `lucide-react`                              | 1.89.0           | the console's icons (06 §3.1)                                          | ISC        | $0   |
| `class-variance-authority`                  | 0.7.1            | shadcn/ui's component variants                                         | Apache-2.0 | $0   |
| `clsx`                                      | 2.1.1            | shadcn/ui's class joining (`cn`)                                       | MIT        | $0   |
| `tailwind-merge`                            | 3.7.3            | shadcn/ui's class merging (`cn`)                                       | MIT        | $0   |
| `@cousj/api-client`                         | workspace        | supabase-js through the one package that may import it (09 §2.6)       | Apache-2.0 | $0   |
| `@playwright/test` (`devDependencies`)      | 1.63.0           | console-e2e (part 3; approved Mon 14 Dec 2026)                         | Apache-2.0 | $0   |
| `@axe-core/playwright` (`devDependencies`)  | 4.14.1           | axe in console-e2e (part 3; approved Mon 14 Dec 2026), with `axe-core` | MPL-2.0    | $0   |

1. **The shadcn/ui sources are written by hand into `src/components/ui/`** (Button, Dialog with its sheet,
   Input and Textarea), following shadcn's own source and themed only through the token variables: the
   `shadcn` CLI fetches from ui.shadcn.com, which the cloud sessions cannot reach, and copying is what the
   CLI does anyway (06 AC-1).
2. **CSP (06 AC-6):** Radix's scroll lock injects a `<style>` that carries the nonce through `get-nonce`
   (B18a); its toasts and focus guards set inline styles through the CSSOM, which `style-src` does not cover.
   The CSP is proven on the Caddy-served build in B18b part 3 (Playwright fails on any violation).
3. **R-1 and supabase-js:** supabase-js holds the literal `sb_secret_` in its key-type test, so the bundle
   check refuses a secret key (`sb_secret_` and at least 8 key characters) instead of the bare prefix (the
   student's answer of Tue 15 Dec 2026; decisions log).
4. **Part 3 (console-e2e):** Playwright and axe are test-only (never in the bundle); the browsers are
   downloaded by `playwright install` from Playwright's own hosts (in CI from part 3c, where the nightly
   caches them). axe-core's
   MPL-2.0 is a file-level copyleft on axe's own files, which the project neither changes nor ships.
5. Every version passed pnpm's 7-day `minimumReleaseAge` and `trustPolicy: no-downgrade` at install.

## Consequences

- No tracker, no network call of its own, no runtime stylesheet: none of these packages sends data anywhere.
- Updates come with the grouped dependency pass of each milestone, as for every other package.
