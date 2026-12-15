# ADR 0009: the console's first dependencies (B18, part 1)

- **Status:** accepted, Wed 11 Nov 2026 (Claude, the libraries design 06 §3.1 and 07 §10 name; the
  student's decision S0-166 started B18 in its own lane)
- **Step:** B18 (the console scaffold; the hosting half waits for B16)
- **Design:** 06 §3.1, §3.3, §6.2, §7.2, §13.2; 07 §10; 09 §2.5, §4.12, A3

## Context

B18 creates `apps/console`, the staff console, so its first packages arrive. The repository rule asks for an
ADR, a licence line and a cost row for each. Design 06 §3.1 names the stack (React 19, Vite, React Router's
data router, Tailwind CSS v4 under shadcn/ui, Vitest with React Testing Library) and 07 §10 the font. This
part installs only what the scaffold uses; the shadcn/ui components and their Radix packages, TanStack Query
and Table, react-hook-form, lucide-react, date-fns and `@sentry/react` arrive with the steps that use them,
each with its own lines here.

## Decision

These packages, at the versions pnpm's `minimumReleaseAge` (7 days) chose; the lockfile is the source of
truth. Every one is MIT except the font (OFL-1.1, allowed for fonts by 09 A3); all cost $0. No package has an
install script (`strictDepBuilds` passed unchanged).

| Package (in the console, `dependencies`) | Version (locked) | Used for                                                     | Licence | Cost |
| ---------------------------------------- | ---------------- | ------------------------------------------------------------ | ------- | ---- |
| `react`, `react-dom`                     | 19.2.3           | the UI runtime (06 §3.1), the app's version                  | MIT     | $0   |
| `react-router`                           | 7.18.5           | the data router, `createBrowserRouter`, lazy pages (06 §3.1) | MIT     | $0   |
| `i18next`, `react-i18next`               | 26.5.11, 17.1.9  | the console.\* keys (06 R-12), already in the app            | MIT     | $0   |
| `zod`                                    | 4.6.7            | `src/config.ts`, the VITE\_\* values (06 §7.2)               | MIT     | $0   |
| `get-nonce`                              | 1.0.1            | the style nonce for react-remove-scroll (06 §6.2 step 4)     | MIT     | $0   |
| `@fontsource-variable/inter`             | 5.3.0            | Inter, self-hosted (07 §10; CSP `font-src 'self'`)           | OFL-1.1 | $0   |

| Package (development only, `devDependencies`)    | Version (locked) | Used for                                                 | Licence | Cost |
| ------------------------------------------------ | ---------------- | -------------------------------------------------------- | ------- | ---- |
| `vite`, `@vitejs/plugin-react`                   | 8.3.4, 6.2.1     | the build and the dev server (06 §3.1, §7.2)             | MIT     | $0   |
| `tailwindcss`, `@tailwindcss/vite`               | 4.3.4, 4.3.4     | Tailwind CSS v4 on the token variables (06 AC-1, 07 §10) | MIT     | $0   |
| `vitest`, `@vitest/coverage-v8`                  | 5.0.5, 5.0.5     | the unit tests and the 70 % floor (06 §13.2, 09 §4.12)   | MIT     | $0   |
| `@testing-library/react`, `@testing-library/dom` | 16.3.3, 10.4.2   | tests by role and name (09 §4.10)                        | MIT     | $0   |
| `jsdom`                                          | 30.1.3           | the DOM the unit tests run in                            | MIT     | $0   |
| `@types/react`, `@types/react-dom`               | 19.2.18, 19.2.7  | type definitions                                         | MIT     | $0   |

- **React Router 7, not 8:** React Router 8.5 needs React 19.2.7 or later, and the app is held on 19.2.3 by
  Expo SDK 57. With `nodeLinker: hoisted`, a second React would sit beside the first and the test library
  would load the other copy. React Router 7.18 takes React 18 or 19 and has the same data router. The move to
  8 goes with the app's next React (Expo SDK 58).
- **React 19.2.3, not 19.3:** the same reason; 06 §3.1 says 19.3 is current. One React for the workspace.
- `jsdom` 30.1.3, not 31: 31.0 was under 7 days old.

## Consequences

- No copyleft package ships; `node tools/checks/licences.ts` passes (566 packages shipped in the app or the
  console); the font is listed for review as a font licence, as 09 A3 allows.
- The console and the app move React together; the console's React Router major follows.

_Correction, Tue 15 Dec 2026 (B17):_ `@sentry/react` will not arrive: there is no error-tracking service (no Sentry, no GlitchTip; the student, 15 Dec 2026).
