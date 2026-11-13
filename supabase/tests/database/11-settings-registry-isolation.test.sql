-- B11b cross-check (Fri 13 Nov 2026): the settings registry's advisory lock stops write skew only under READ
-- COMMITTED, where each read after the lock sees the save the previous writer committed. A REPEATABLE READ
-- writer would read its old snapshot after the lock and could pass a pair that is no longer valid, so the check
-- refuses it, as private.audit_log_chain does (b03c). Rolled back.
begin isolation level repeatable read;
select plan(1);

set constraints all immediate;
select throws_ok(
  $$update public.app_settings set value = '31' where key = 'trip.publish_min_lead'$$,
  'PT409',
  'invalid_state',
  'registry: a save at REPEATABLE READ is refused (the lock prevents write skew only under READ COMMITTED)'
);

select * from finish();
rollback;
