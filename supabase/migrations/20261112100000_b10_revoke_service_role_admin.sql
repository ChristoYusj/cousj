-- B10 (the student's decision of Thu 12 Nov 2026; docs/decisions-log.md, B10): service_role loses the
-- EXECUTE the platform's default privileges gave it on these public RPCs (B03a's default revoke and each
-- RPC's own revoke named public and anon only). service_role is the key of the Edge Functions, which call
-- svc.* only (03 §1.1, 08 §7.1); get_public_config() is for the app and the console, anon and authenticated
-- (01 §21, 02 DM-2), and no Edge Function calls it. Proven by the generated supabase/tests/rpc/*.test.sql
-- (svc: 42501). Forward-only; no table or column changes.
revoke execute on function public.get_public_config() from service_role;
revoke execute on function public.admin_grant_role(uuid, public.staff_role, text) from service_role;
revoke execute on function public.admin_revoke_role(uuid, public.staff_role, text) from service_role;

-- B10 pass 2 (/code-review high, Thu 12 Nov 2026; F1): the platform's default privileges also give service_role
-- EXECUTE on every function postgres creates later in public, so each new public RPC would get it back. The
-- default is revoked too, in public and private (02 §1.3: service_role executes svc.* only; svc is left as
-- it is, since the Edge Functions call svc.*). Proven by 00-baseline.test.sql's DM-3 probe and by the generated
-- catalog check of each public RPC (supabase/tests/rpc/*.test.sql).
alter default privileges for role postgres in schema public, private revoke execute on functions from service_role;
