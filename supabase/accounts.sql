-- Accounts (Google sign-in). Run once in the Supabase dashboard: SQL Editor -> paste -> Run.
-- Safe to run again.
--
-- The browser is never trusted: the anon key is public, so these rules are the only thing that
-- protects the data. A signed-in player can read and write their own row, nothing else.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 16 and name = btrim(name) and name !~ '[[:cntrl:]]'),
  created_at timestamptz not null default now()
);

-- profile page (added later): which drawn figure and which colour the player likes
alter table public.profiles add column if not exists avatar smallint not null default 0 check (avatar between 0 and 31);
alter table public.profiles add column if not exists color smallint not null default 0 check (color between 0 and 11);

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant insert (id, name) on table public.profiles to authenticated;
grant update (name, avatar, color) on table public.profiles to authenticated;

drop policy if exists "read own profile" on public.profiles;
create policy "read own profile" on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles
  for insert to authenticated with check ((select auth.uid()) = id);

drop policy if exists "rename own profile" on public.profiles;
create policy "rename own profile" on public.profiles
  for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- "Konto löschen": removes the caller's own login; the profile and all sessions go with it.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
