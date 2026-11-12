-- The canary (design 08 §7.5; B10): a TEST-ONLY migration, applied by tools/security/canary.ts to the local
-- database (and in CI's canary job), never by `supabase db reset` or a deploy: it is outside
-- supabase/migrations. It gives private.canary a deliberately wrong policy and the grant that makes it
-- visible, so the generated supabase/tests/rls/private.canary.test.sql must fail, as the matrix says no one
-- reads it. canary.ts drops the table after the run. Fictitious data only.
create table private.canary (
  id int primary key,
  note text not null
);
alter table private.canary enable row level security;
create policy canary_wrong on private.canary for select to authenticated using (true);
grant select on private.canary to authenticated;
insert into private.canary (id, note) values (1, 'the canary row');
