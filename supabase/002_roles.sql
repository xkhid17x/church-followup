-- User roles. 1) Replace bry.tangonan@gmail.com below. 2) Run the whole file in Supabase > SQL Editor.
begin;
create table if not exists public.app_users (
  email text primary key check (email = lower(email)),
  role text not null check (role in ('super','admin','head')),
  grp text check (grp in ('Youth','Yamo','Men','Ladies','Kids')),
  check ((role = 'head') = (grp is not null)));
insert into public.app_users(email, role) values (lower('bry.tangonan@gmail.com'), 'super')
  on conflict (email) do update set role = 'super', grp = null;
do $$ begin if exists (select 1 from public.app_users where email = 'bry.tangonan@gmail.com') then
  raise exception 'Replace bry.tangonan@gmail.com first'; end if; end $$;

create or replace function public.me() returns text language sql stable as
  $$ select lower(auth.jwt() ->> 'email') $$;
create or replace function public.my_role() returns text language sql stable security definer set search_path = '' as
  $$ select role from public.app_users where email = public.me() $$;
create or replace function public.my_group() returns text language sql stable security definer set search_path = '' as
  $$ select grp from public.app_users where email = public.me() $$;

alter table public.app_users enable row level security;
drop policy if exists "read users" on public.app_users;
drop policy if exists "super manages users" on public.app_users;
create policy "read users" on public.app_users for select to authenticated
  using (email = public.me() or public.my_role() = 'super');
create policy "super manages users" on public.app_users for all to authenticated
  using (public.my_role() = 'super' and email <> public.me())
  with check (public.my_role() = 'super' and email <> public.me());
grant select, insert, update, delete on public.app_users to authenticated;

-- Only Super User and Church admin may touch the data table directly.
do $$ declare p record; begin
  for p in select policyname from pg_policies where schemaname='public' and tablename='kv' loop
    execute format('drop policy %I on public.kv', p.policyname);
  end loop; end $$;
alter table public.kv enable row level security;
create policy "staff" on public.kv for all to authenticated
  using (public.my_role() in ('super','admin')) with check (public.my_role() in ('super','admin'));

-- Ids of the members in one fellowship.
create or replace function public.group_ids(g text) returns setof text language sql stable security definer set search_path = '' as
  $$ select m->>'id' from public.kv k, jsonb_array_elements(k.value) m
     where k.key = 'members' and coalesce(nullif(m->>'ageGroup',''), m->>'group') = g $$;

-- Ministry heads read through this: only their own group's records come back.
create or replace function public.head_get(k text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g text := public.my_group(); v jsonb;
begin
  if g is null then raise exception 'Not allowed'; end if;
  select value into v from public.kv where key = k;
  if v is null then return null; end if;
  if k = 'members' or k like 'attendance:%' then
    return coalesce((select jsonb_agg(x) from jsonb_array_elements(v) x
      where x->>'id' in (select public.group_ids(g))), '[]');
  elsif k = 'followupContacts' then
    return coalesce((select jsonb_object_agg(e.key, e.value) from jsonb_each(v) e
      where e.key in (select public.group_ids(g))), '{}');
  elsif k in ('attendanceDates','followupSettings','rosterSeeded','followupClearedSunday') then return v;
  end if;
  raise exception 'Not allowed';
end $$;

-- Ministry heads save through this: other groups' records are always kept as they are.
create or replace function public.head_set(k text, v jsonb) returns jsonb language plpgsql security definer set search_path = '' as $$
declare g text := public.my_group(); old jsonb; res jsonb; mine text[];
begin
  if g is null then raise exception 'Not allowed'; end if;
  if k not in ('members','followupContacts','attendanceDates') and k not like 'attendance:%' then
    return public.head_get(k);  -- shared settings are read-only
  end if;
  perform pg_advisory_xact_lock(hashtext('head_set'));
  select value into old from public.kv where key = k for update;
  mine := array(select public.group_ids(g));
  if k = 'members' then
    if jsonb_array_length(v) = 0 and cardinality(mine) > 1 then raise exception 'Refusing to delete the whole group'; end if;
    old := coalesce(old,'[]');
    res := coalesce((select jsonb_agg(x) from jsonb_array_elements(old) x where not (x->>'id' = any(mine))),'[]')
        || coalesce((select jsonb_agg(x || jsonb_build_object('ageGroup',g,'group',g)) from jsonb_array_elements(v) x
             where x->>'id' = any(mine)
                or not exists (select 1 from jsonb_array_elements(old) o where o->>'id' = x->>'id')),'[]');
  elsif k like 'attendance:%' then
    res := coalesce((select jsonb_agg(x) from jsonb_array_elements(coalesce(old,'[]')) x where not (x->>'id' = any(mine))),'[]')
        || coalesce((select jsonb_agg(x) from jsonb_array_elements(v) x where x->>'id' = any(mine)),'[]');
  elsif k = 'followupContacts' then
    res := coalesce((select jsonb_object_agg(e.key,e.value) from jsonb_each(coalesce(old,'{}')) e where not (e.key = any(mine))),'{}')
        || coalesce((select jsonb_object_agg(e.key,e.value) from jsonb_each(v) e where e.key = any(mine)),'{}');
  else
    res := (select coalesce(jsonb_agg(d order by d),'[]') from (
      select jsonb_array_elements_text(coalesce(old,'[]')) d union select jsonb_array_elements_text(v)) s);
  end if;
  insert into public.kv(key, value, updated_at) values (k, res, now())
    on conflict (key) do update set value = excluded.value, updated_at = now();
  return public.head_get(k);
end $$;

revoke execute on function public.group_ids(text), public.head_get(text), public.head_set(text,jsonb) from public, anon, authenticated;
grant execute on function public.head_get(text), public.head_set(text,jsonb) to authenticated;
commit;
