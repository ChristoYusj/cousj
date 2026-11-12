# Step record

<!--
The step record (S0-163; design 09 §3.2), made from evidence/steps/TEMPLATE.md. Every output here is pasted
from a real run on the local stack (Thu 12 and Fri 13 Nov 2026). Fictitious data only.
-->

## Step

Step: B11 part a · Identity, consent, places and settings schema: the member, block and place tables
Issue: #87
Design: 02 §6.1.5, §6.1.7, §6.1.8, §6.1.1 (`home_campus_id`), §6.1.9 (`campus_id`), §6.2.1, §6.2.2, §6.7.1, §5.1, §5.3, §6.14, §11, §12, §14.1; 03 §1.1, §1.2, §8.1 (T-SEC-1..3); 08 §7, P1.4; `docs/design/campuses.json`, `campuses.md`
Security-critical: yes (the card's header; migrations and policies)
Lanes on the pull request: none (no screen)

## Goal and scope

B11 is split in three parts (issue #87): this is part a. Delivered: the tables `attestations`, `consents` (append-only), `legal_documents`, `blocks` (table, RLS, `private.block_set`, `private.is_blocked_between`, `private.rls_block_set` only), `campuses` and `places`, exactly as 02 names their columns, enums, constraints, indexes and policies; the two campus columns B09 left for this step (`faculties.campus_id`, `profiles.home_campus_id`, the latter outside the column grant); the 9 campus reference rows of 02 §14.1 in `supabase/seed.sql` (all active; `location` the reference point of `campuses.json`; `geofence` the OSM outline for CSM, CST, CSH, CIS and CLS, null elsewhere; `aliases` `{CSS}` for CFDSS); rows in `security/rls-matrix.yaml` and `rpc-matrix.yaml` (drafted by Claude, cited per cell), `pnpm rls:gen`, persona fixture rows, `docs/data-inventory.yaml` rows for every new column, and the hand-written `supabase/tests/database/09-member-places.test.sql` (shape, constraints, cascades, append-only, the block helpers, the seed, T-GRANT-1, T-GRANT-3, T-FN-1, T-SEC-1..3).

Left out: B11b (`private.idempotency_keys`, `private.rate_limit_counters`, the 03 §1 helpers, the `app_settings` rows); B11c (`security/inventory-check.ts`, the ERD, `pnpm db:types`, the boot runner); the reference seed of `places` (about 50, 02 §14.1) and `legal_documents` v1 (no researched list or final text exists in the repo yet; open questions below); T-SEC-4 (no client RPC on these tables exists yet: they arrive with `record_consent`, `confirm_age_18`, `block_user` …).

## Brief and concept rows

S-02 and S-03 (RLS and role rows of the new tables; no status change: B11b and B11c are still to come).

## Tests first (pass 1)

Red test commit (the first commit of the step, `test(db): ...`), full SHA as built (the orchestrator updates it after the rebase): RED_SHA

Red output of that commit (`pnpm db:test` after `pnpm db:reset`, no migration or seed yet; trimmed). Every generated file loads the persona fixtures, which now insert into the B11a tables, so each fails at the first missing relation; the hand-written file fails at its first column check:

```text
psql:/dev/cousj-wt-b11/supabase/tests/fixtures/personas.sql:82: ERROR:  relation "public.attestations" does not exist   (x23, one per generated file)
psql:/dev/cousj-wt-b11/supabase/tests/database/09-member-places.test.sql:37: ERROR:  relation "public.attestations" does not exist
LINE 1: select is(pg_temp.columns_of('public.attestations'), array[
/dev/cousj-wt-b11/supabase/tests/database/09-member-places.test.sql        (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
  Parse errors: Bad plan.  You planned 93 tests but ran 0.
/dev/cousj-wt-b11/supabase/tests/rls/public.attestations.test.sql          (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.blocks.test.sql                (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.campuses.test.sql              (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.consents.test.sql              (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.legal_documents.test.sql       (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
/dev/cousj-wt-b11/supabase/tests/rls/public.places.test.sql                (Wstat: 768 (exited 3) Tests: 0 Failed: 0)
Files=33, Tests=392,  3 wallclock secs ( 0.14 usr  0.07 sys +  0.38 cusr  0.20 csys =  0.79 CPU)
Result: FAIL
```

Baseline before the step (main 18ea093, same stack): `Files=26, Tests=1504`, `Result: PASS`.

GREEN_PLACEHOLDER
