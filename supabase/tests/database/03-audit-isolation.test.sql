-- B03c review round 1 (Codex): the chain is read and extended under READ COMMITTED only; a writer at
-- REPEATABLE READ could link to a stale head, so private.audit() refuses it. Rolled back.
begin isolation level repeatable read;
select plan(1);

create or replace function private.audit_catalogue() returns jsonb
language sql immutable set search_path = ''
as $$ select '{"consent.grant": {"fields": [], "reason": false}}'::jsonb $$;

select throws_ok(
  $$select private.audit(null, 'consent.grant', 'consents', 'rr', '{}', null)$$,
  'PT409',
  'invalid_state',
  'audit refuses a REPEATABLE READ transaction'
);

select * from finish();
rollback;
