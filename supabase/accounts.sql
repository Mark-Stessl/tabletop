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
alter table public.profiles add column if not exists avatar smallint not null default 0 check (avatar between 0 and 255);
-- live databases made before the figure sets grew past 31: alter table public.profiles drop constraint profiles_avatar_check, add constraint profiles_avatar_check check (avatar >= 0 and avatar <= 255);
alter table public.profiles add column if not exists color smallint not null default 0 check (color between 0 and 26); -- shop.sql says which ones are free

-- the dice skin worn (0 = each game's own) and the games that keep their own die; shop.sql says which skins one may wear
alter table public.profiles add column if not exists dice smallint not null default 0 check (dice between 0 and 99);
alter table public.profiles add column if not exists dice_off text[] not null default '{}' check (dice_off <@ array['mensch', 'stadtgold', 'wolkenkurbel'] and cardinality(dice_off) <= 3);

alter table public.profiles enable row level security;

revoke all on table public.profiles from public, anon, authenticated;
grant select on table public.profiles to authenticated;
grant insert (id, name) on table public.profiles to authenticated;
grant update (name, avatar, color, dice, dice_off) on table public.profiles to authenticated;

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

-- Coins. The balance only ever changes inside the two functions below: no column grant lets the
-- browser write it, and it never sends an amount.
alter table public.profiles add column if not exists coins integer not null default 0 check (coins >= 0);

create table if not exists public.match_players (
  match text not null check (match ~ '^[0-9a-f]{32}$'),
  user_id uuid not null references auth.users (id) on delete cascade,
  seat text not null check (char_length(seat) between 1 and 64),
  joined_at timestamptz not null default now(),
  result jsonb,
  reported_at timestamptz,
  awarded integer not null default 0,
  primary key (match, user_id),
  unique (match, seat)
);
-- set when somebody was paid on going bankrupt, before the match ended: they are not paid again
alter table public.match_players add column if not exists out_at timestamptz;
alter table public.match_players enable row level security;
revoke all on table public.match_players from public, anon, authenticated;

-- which game a match was: fast games count their minutes longer (see coin_pace)
alter table public.match_players add column if not exists game text check (game is null or char_length(game) <= 16);

-- how much a minute of this game is worth: a round of Farbblitz is over in a few minutes, a Stadtgold
-- match takes hours, so the same pay tiers are reached after a different time
create or replace function public.coin_pace(p_game text) returns numeric
language sql immutable set search_path = ''
as $$
  select case p_game when 'farbblitz' then 3.0 when 'hoppel' then 2.0 when 'orakel' then 2.0 when 'mensch' then 1.5 when 'donnerbalken' then 1.5 when 'wolkenkurbel' then 4.0 when 'crocodoc' then 3.0 when 'eichhoernchen' then 2.0 when 'zinnenwacht' then 2.0 else 1.0 end
$$;

-- a match began and the caller sits at this seat
drop function if exists public.coins_start(text, text);
create or replace function public.coins_start(p_match text, p_seat text, p_game text default null) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  insert into public.match_players (match, user_id, seat, game) values (p_match, auth.uid(), p_seat, p_game)
    on conflict do nothing;
end;
$$;

-- a match ended with these places: [[seat, place, isBot], ...]. Returns the caller's coins for it.
create or replace function public.coins_report(p_match text, p_result jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me public.match_players;
  p public.match_players;
  mine jsonb;
  since timestamptz;
  minutes numeric;
  worth integer;
  company boolean;
  beaten numeric;
  total integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(p_result) is distinct from 'array' or jsonb_array_length(p_result) not between 2 and 8 then
    raise exception 'bad result';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_result) e
    where jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 3 or jsonb_typeof(e -> 0) <> 'string'
      or jsonb_typeof(e -> 1) <> 'number' or (e ->> 1)::numeric not between 1 and 8 or jsonb_typeof(e -> 2) <> 'boolean'
  ) or (select count(distinct e ->> 0) from jsonb_array_elements(p_result) e) <> jsonb_array_length(p_result) then
    raise exception 'bad result';
  end if;

  -- reports of one match are handled one after the other
  perform 1 from public.match_players where match = p_match order by user_id for update;
  select * into me from public.match_players where match = p_match and user_id = auth.uid();
  if not found then
    return 0;
  end if;
  if me.result is null then
    update public.match_players set result = p_result,
      reported_at = case when out_at is null then clock_timestamp() else reported_at end
      where match = p_match and user_id = me.user_id;
  elsif me.result <> p_result then
    return me.awarded;
  end if;
  if not exists (select 1 from jsonb_array_elements(p_result) e where e ->> 0 = me.seat and not (e ->> 2)::boolean)
    or exists (select 1 from public.match_players where match = p_match and result <> p_result) then
    return me.awarded;
  end if;

  for p in select * from public.match_players where match = p_match and result = p_result order by user_id loop
    select e into mine from jsonb_array_elements(p_result) e where e ->> 0 = p.seat and not (e ->> 2)::boolean;
    continue when mine is null or p.out_at is not null;
    -- time already paid for in another match does not count twice
    select greatest(p.joined_at, coalesce(max(reported_at), p.joined_at)) into since from public.match_players
      where user_id = p.user_id and match <> p_match and awarded > 0 and reported_at <= p.reported_at;
    minutes := extract(epoch from (p.reported_at - since)) / 60 * public.coin_pace(p.game);
    -- with another real player at the table coins count from the first minute, alone with bots after three
    company := exists (select 1 from jsonb_array_elements(p_result) e where e ->> 0 <> p.seat and not (e ->> 2)::boolean);
    worth := case when minutes < 3 then case when not company or since > p.joined_at then 0 when minutes < 1 then 2 else 3 end when minutes < 15 then 5 when minutes < 30 then 10
      when minutes < 60 then 20 when minutes < 90 then 30 else 40 end;
    -- everybody placed behind: a bot is a third, and so is an account that has not confirmed
    select coalesce(sum(case
        when (e ->> 2)::boolean then 1.0 / 3
        when o.user_id is not null and o.result is null and o.out_at is null then 1.0 / 3
        else 1 end), 0) into beaten
      from jsonb_array_elements(p_result) e
      left join public.match_players o on o.match = p_match and o.seat = e ->> 0
      where (e ->> 1)::numeric > (mine ->> 1)::numeric;
    total := round(beaten * worth);
    -- a long evening pays the losers a little too: four real minutes with another real player
    if company and minutes >= 4 * public.coin_pace(p.game) then
      total := greatest(total, round(worth * 0.4));
    end if;
    -- nobody leaves with empty hands: 3 with another real player, else 1 (not for matches of a few seconds)
    if p.reported_at - since >= interval '20 seconds' then
      total := greatest(total, case when company then 3 else 1 end);
    end if;
    if total > p.awarded then
      update public.profiles set coins = coins + total - p.awarded where id = p.user_id;
      update public.match_players set awarded = total where match = p_match and user_id = p.user_id;
    end if;
  end loop;

  return (select awarded from public.match_players where match = p_match and user_id = auth.uid());
end;
$$;

-- the caller is finished while the match goes on (bankrupt, home, last card played): their place is
-- final, so they are paid now. p_result as above, everybody still playing sharing the next place
-- (the first to finish may hold place 1 themselves).
create or replace function public.coins_out(p_match text, p_result jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  me public.match_players;
  mine jsonb;
  since timestamptz;
  minutes numeric;
  worth integer;
  company boolean;
  beaten numeric;
  total integer;
begin
  if auth.uid() is null then
    raise exception 'not signed in';
  end if;
  if jsonb_typeof(p_result) is distinct from 'array' or jsonb_array_length(p_result) not between 2 and 8 then
    raise exception 'bad result';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_result) e
    where jsonb_typeof(e) <> 'array' or jsonb_array_length(e) <> 3 or jsonb_typeof(e -> 0) <> 'string'
      or jsonb_typeof(e -> 1) <> 'number' or (e ->> 1)::numeric not between 1 and 8 or jsonb_typeof(e -> 2) <> 'boolean'
  ) or (select count(distinct e ->> 0) from jsonb_array_elements(p_result) e) <> jsonb_array_length(p_result) then
    raise exception 'bad result';
  end if;

  perform 1 from public.match_players where match = p_match order by user_id for update;
  select * into me from public.match_players where match = p_match and user_id = auth.uid();
  if not found then
    return 0;
  end if;
  -- paid once: here or at the end, never both
  if me.out_at is not null or me.result is not null then
    return me.awarded;
  end if;
  select e into mine from jsonb_array_elements(p_result) e where e ->> 0 = me.seat and not (e ->> 2)::boolean;
  if mine is null then
    return me.awarded;
  end if;

  select greatest(me.joined_at, coalesce(max(reported_at), me.joined_at)) into since from public.match_players
    where user_id = me.user_id and match <> p_match and awarded > 0;
  minutes := extract(epoch from (clock_timestamp() - since)) / 60 * public.coin_pace(me.game);
  company := exists (select 1 from jsonb_array_elements(p_result) e where e ->> 0 <> me.seat and not (e ->> 2)::boolean);
  worth := case when minutes < 3 then case when not company or since > me.joined_at then 0 when minutes < 1 then 2 else 3 end when minutes < 15 then 5 when minutes < 30 then 10
    when minutes < 60 then 20 when minutes < 90 then 30 else 40 end;
  -- beaten: those who went out before me
  select coalesce(sum(case when (e ->> 2)::boolean then 1.0 / 3 else 1 end), 0) into beaten
    from jsonb_array_elements(p_result) e where (e ->> 1)::numeric > (mine ->> 1)::numeric;
  total := round(beaten * worth);
  -- the same little share after a long evening, also for who goes out first (see coins_report)
  if company and minutes >= 4 * public.coin_pace(me.game) then
    total := greatest(total, round(worth * 0.4));
  end if;
  if clock_timestamp() - since >= interval '20 seconds' then
    total := greatest(total, case when company then 3 else 1 end);
  end if;
  update public.profiles set coins = coins + total where id = me.user_id;
  update public.match_players set out_at = clock_timestamp(), reported_at = clock_timestamp(), awarded = total
    where match = p_match and user_id = me.user_id;
  return total;
end;
$$;

revoke all on function public.coins_out(text, jsonb) from public, anon;
grant execute on function public.coins_out(text, jsonb) to authenticated;

revoke all on function public.coins_start(text, text, text) from public, anon;
grant execute on function public.coins_start(text, text, text) to authenticated;
revoke all on function public.coin_pace(text) from public, anon, authenticated;
revoke all on function public.coins_report(text, jsonb) from public, anon;
grant execute on function public.coins_report(text, jsonb) to authenticated;
