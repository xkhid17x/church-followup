-- Only listed staff can read or change app data.
-- 1. Replace the email below with the one you sign in with.
-- 2. Run the whole file in Supabase > SQL Editor.
begin;

create table if not exists public.app_admins (email text primary key);
insert into public.app_admins (email) values ('YOUR-EMAIL@example.com')
  on conflict do nothing;

-- Stops everything if the placeholder was not replaced (avoids locking you out).
do $$ begin
  if exists (select 1 from public.app_admins where email = 'YOUR-EMAIL@example.com') then
    raise exception 'Replace YOUR-EMAIL@example.com first';
  end if;
end $$;

alter table public.app_admins enable row level security;
drop policy if exists "read own admin row" on public.app_admins;
create policy "read own admin row" on public.app_admins for select to authenticated
  using (lower(email) = lower(auth.jwt() ->> 'email'));
grant select on public.app_admins to authenticated;

-- Remove old rules on kv (any permissive rule would still let others in).
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='kv' loop
    execute format('drop policy %I on public.kv', p.policyname);
  end loop;
end $$;

alter table public.kv enable row level security;
create policy "admins only" on public.kv for all to authenticated
  using (exists (select 1 from public.app_admins a where lower(a.email) = lower(auth.jwt() ->> 'email')))
  with check (exists (select 1 from public.app_admins a where lower(a.email) = lower(auth.jwt() ->> 'email')));

commit;
