# Security policy

CoUSJ is a student competition project for the USJ community. It holds only fictitious data until it is
handed over to USJ.

## Reporting a vulnerability

Please do not open a public issue. Report it privately with GitHub's private vulnerability reporting: on the
repository's **Security** tab, choose **Report a vulnerability**. Only the maintainer sees the report.

Include what you found, how to reproduce it, and what it affects. You will get an answer within five
working days.

## Scope

- The mobile app (`apps/mobile`), the admin console (`apps/console`), the database, its policies and the
  Edge Functions (`supabase/`), and the deployment files (`infra/`).
- Security testing is only allowed against your own local stack. Never test the staging host or any USJ
  system without written permission.

## How the project handles security

The controls, tests and evidence are described in the design (`docs/design/08-security-privacy.md`) and,
at the end of the project, in the Security & Privacy Dossier (`docs/sd/`).
