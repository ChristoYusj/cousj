# ADR 0023: the console is built on the staging host, in the pinned node image (B18c)

- **Status:** accepted, Thu 17 Dec 2026 (the PC manager on the student's instruction, 22:10 local: build on the server from the same reviewed commit; Claude, technical, for the rest)
- **Step:** B18c, `infra/scripts/deploy.sh` (`build_console`, `console_swap`). **Design:** 01 §5.4.5, §7.2; 06 §6.2, §7; 08 §23.1

## Context

The host has no Node and `deploy.sh` ran no repository code for the console, so nothing put the built console in the
folder Caddy serves. Sending the build over the deploy key (a tar on standard input) was reviewed and dropped: it let
the key publish script on the console's origin that no commit contains. A public registry image would tie the build
to the commit but needs a student click and a public package.

## Decision

`deploy.sh` builds the console from the commit it deploys, on the host, after preflight and before it touches the
database or the stack. Nothing but the commit's name travels over the key.

- **Image:** the first `node:` line of the release's `infra/compose/images.lock` (`node:24.23.0-alpine3.23` by digest,
  already pinned for ADR 0022; Node 24.15 or newer is needed by jsdom 30, so the pin may not go below it).
- **Two containers:** (1) install: network on, the package store mounted, `pnpm install --frozen-lockfile
--ignore-scripts --config.package-import-method=copy`, so no dependency code runs and no hardlink reaches the store;
  (2) build: `--network none`, no store mount. Both run as uid 1000 with every capability dropped, `no-new-privileges`,
  a read-only root, 2.5 GB of memory and swap, Node's heap capped at 1.5 GB, 2 CPUs, 1024 PIDs, 20 minutes, `--init`,
  and no host environment, socket or `.env`. A container left by a timeout is removed by name before and after each run.
- **Memory:** the build is refused (nothing changed) when `MemAvailable` is under 2.5 GB. Measured on the same image and
  flags with Docker here (16 GB VM, cold store): install 37 s, build 5 s, peak about 1.5 GB for the install. Not yet
  measured on the 8 GB VM beside the stack (first deploy, Fri 18 Dec); if it does not fit, nothing falls back to an
  upload or a registry image.
- **Install:** the result is checked (literal path, `index.html`, only files and folders), stripped of setuid, setgid and
  sticky bits, held, and after the smoke test the contents of Caddy's folder are replaced in place (the folder is never
  renamed) with the old contents kept in `console-previous`; a failure later in the deploy puts them back, and
  `deploy.sh console-rollback` swaps by hand.

| Item                                                   | Licence                                                   | Cost |
| ------------------------------------------------------ | --------------------------------------------------------- | ---- |
| `node:24.23.0-alpine3.23` (the build, a second use)    | MIT (Node.js); Alpine's packages, unmodified, not shipped | $0   |
| pnpm 11 (via Corepack, pinned by hash in package.json) | MIT                                                       | $0   |
| the console's npm packages (the lockfile's own)        | as in the generated licence report (09 §9.3)              | $0   |

## Consequences

- The staging host needs outbound HTTPS to `registry-1.docker.io` (the image, once) and `registry.npmjs.org`.
- The package store (`/opt/cousj/cache/pnpm-store`, about 600 MB) is kept between deploys; it is only read by the
  install container, which runs no dependency code.
- A deploy takes about a minute longer; a failed build refuses the deploy, so a broken console blocks API deploys until it
  is fixed or reverted.
- No disk quota: the build copy, the incoming and previous folders and the store share the disk with the data (a full
  disk fails the deploy before the database is touched).
