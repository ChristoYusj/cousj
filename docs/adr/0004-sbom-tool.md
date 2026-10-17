# ADR 0004: the SBOM tool (B02b)

- **Status:** accepted, Sat 17 Oct 2026
- **Step:** B02b (scanners)
- **Design:** 08 §18.1 (the SBOM row), 09 §5.11, the 09 SBOM row (B02 picks the generator), 09 §7 (the release)

## Context

A software bill of materials (SBOM) lists every library a release contains, with its version, its
checksum and its licence, in a standard format (CycloneDX). The release attaches one (09 §7). 08 §18.1
names `@cyclonedx/cyclonedx-npm`, but that tool reads npm's lockfile and does not support pnpm (its
maintainer says so); the 09 SBOM row leaves the choice to B02 between generators that read
`pnpm-lock.yaml`.

The B02 research (Sat 17 Oct 2026) ran three candidates on a copy of this repository, offline, and read the source of a fourth (syft, whose download was not allowed):

| Candidate                                  | Result                                                                                                                |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm sbom` (built into pnpm since 11.0.0) | CycloneDX 1.6 and 1.7 valid; the 169 lockfile packages; licences when the store is installed; dev dependencies marked |
| `@cyclonedx/cyclonedx-npm` 6.0.1           | fails without an npm lockfile; with errors ignored, every package wrongly marked as a production dependency           |
| `@cyclonedx/cdxgen` 12.8.5                 | valid, but 48 MB installed (a 4.7 GB container) and a new dependency                                                  |
| syft 1.54.0                                | cannot tell development from production dependencies in a v9 lockfile; no licences offline                            |

## Decision

Use pnpm's built-in `pnpm sbom` at release, on the Linux release runner after
`pnpm install --frozen-lockfile`:

```text
pnpm sbom --sbom-format cyclonedx --sbom-spec-version 1.6 --sbom-type application --out sbom.cdx.json
```

`release.yml` (a later step) runs it and attaches `sbom.cdx.json` to the draft release.

## Consequences

- No new dependency, binary, container or checksum: pnpm is already pinned by the `packageManager`
  hash. Licence MIT; cost $0.
- Known limits of pnpm 11.28.5: the dependency graph is a tree (about a third of the links between
  packages are missing; pnpm 12 fixes it); spec 1.5 output is invalid, so 1.6 is used; the component
  order can vary between runs. The list of components, their hashes and licences is complete, and that
  is what the licence and vulnerability checks use.
- A JavaScript lockfile does not cover the app's native Android and iOS libraries; whether the APK needs
  its own SBOM is decided with `release.yml`.
- 08 §18.1's SBOM row and 09 §5.11's container list are amended in the B02b PR.
