-- Canary (B03a proof, throwaway branch): a table members can read, without row level security.
create table public.canary (id int primary key);
grant select on public.canary to authenticated;
