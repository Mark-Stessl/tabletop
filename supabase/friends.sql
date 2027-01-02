-- Friends, player cards and titles. Run once after accounts.sql and shop.sql. Safe to run again.
--
-- No table in here can be read or written by the browser: everything goes through the functions below, and each of
-- them looks at auth.uid() itself. Who knows a player's id may see their card; the id is a random uuid that only
-- friends and people in the same room get to see. Somebody asked by code stays without an id until they say yes.

-- ---------- titles ----------
alter table public.profiles add column if not exists title smallint not null default 0 check (title between 0 and 99);
grant update (title) on table public.profiles to authenticated;

alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items add constraint shop_items_kind_check check (kind in ('avatar', 'color', 'dice', 'title'));
insert into public.shop_items (kind, idx, price) values ('title', 5, 500) on conflict (kind, idx) do update set price = excluded.price;

create index if not exists match_players_user on public.match_players (user_id);

-- every finished match of a player with the place they took. Who left early has no result of their own: another
-- player's report says where they ended up.
create or replace function public.places_of(p_id uuid) returns table (match text, game text, place integer, at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select m.match, m.game, (e ->> 1)::numeric::integer, m.joined_at
  from public.match_players m
  cross join lateral (
    select x.result from public.match_players x where x.match = m.match and x.result is not null
    order by (x.user_id = m.user_id) desc, x.user_id limit 1
  ) r
  cross join lateral jsonb_array_elements(r.result) e
  where m.user_id = p_id and e ->> 0 = m.seat and not (e ->> 2)::boolean
$$;
revoke all on function public.places_of(uuid) from public, anon, authenticated;

-- what a title asks for: wins in a game (the same list as client/src/ui/profile/titles.ts), or a purchase
create or replace function public.title_earned(p_id uuid, p_title integer) returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_title = 0
    or exists (select 1 from public.purchases where user_id = p_id and kind = 'title' and idx = p_title)
    or exists (
      select 1 from (values (1, 'crocodoc', 10), (2, 'eialarm', 10), (3, 'orakel', 5), (4, 'mensch', 10)) t (idx, game, wins)
      where t.idx = p_title and (select count(*) from public.places_of(p_id) p where p.game = t.game and p.place = 1) >= t.wins
    )
$$;
revoke all on function public.title_earned(uuid, integer) from public, anon, authenticated;

create or replace function public.check_title() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.title is distinct from old.title and not public.title_earned(new.id, new.title) then
    raise exception 'title not earned';
  end if;
  return new;
end;
$$;
revoke all on function public.check_title() from public, anon, authenticated;
drop trigger if exists profiles_check_title on public.profiles;
create trigger profiles_check_title before update of title on public.profiles
  for each row execute function public.check_title();

-- ---------- friend code ----------
alter table public.profiles add column if not exists code text unique;

create or replace function public.new_friend_code() returns text
language plpgsql volatile security definer set search_path = ''
as $$
declare
  words text[] := array['HASE', 'EULE', 'DACHS', 'FUCHS', 'IGEL', 'LUCHS', 'OTTER', 'RABE', 'WOLF', 'BIBER', 'KRABBE', 'MARDER', 'ELCH', 'GANS', 'HENNE', 'KATER', 'LAMA', 'MOLCH', 'PANDA', 'ROBBE', 'SPATZ', 'TIGER', 'UNKE', 'WAL', 'ZIEGE', 'AMSEL', 'BISON', 'FALKE', 'GECKO', 'HAMSTER', 'KOALA', 'KROKO'];
  c text;
begin
  loop
    c := words[1 + floor(random() * cardinality(words))::integer] || '-' || lpad(floor(random() * 10000)::integer::text, 4, '0');
    exit when not exists (select 1 from public.profiles where code = c);
  end loop;
  return c;
end;
$$;
revoke all on function public.new_friend_code() from public, anon, authenticated;

create or replace function public.give_code() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  new.code := public.new_friend_code();
  return new;
end;
$$;
revoke all on function public.give_code() from public, anon, authenticated;
drop trigger if exists profiles_give_code on public.profiles;
create trigger profiles_give_code before insert on public.profiles
  for each row execute function public.give_code();
-- one by one, so that each sees the codes given before it
do $$
declare p uuid;
begin
  for p in select id from public.profiles where code is null loop
    update public.profiles set code = public.new_friend_code() where id = p;
  end loop;
end;
$$;

-- ---------- friends ----------
-- one row for two people, the smaller id first
create table if not exists public.friends (
  link uuid primary key default gen_random_uuid(),
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  asked_by uuid not null,
  accepted boolean not null default false,
  -- said no: the one who asked is not told and cannot ask again
  declined boolean not null default false,
  since timestamptz not null default now(),
  -- the last invitation from a to b and from b to a
  a_invited timestamptz,
  b_invited timestamptz,
  unique (a, b),
  check (a < b and asked_by in (a, b) and not (accepted and declined))
);
create index if not exists friends_b on public.friends (b);
alter table public.friends enable row level security;
revoke all on table public.friends from public, anon, authenticated;

-- the lobby a player waits in, so friends can come along
create table if not exists public.friend_rooms (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null check (code ~ '^[A-Z]{4}$'),
  game text not null check (char_length(game) between 1 and 16),
  at timestamptz not null default now()
);
alter table public.friend_rooms enable row level security;
revoke all on table public.friend_rooms from public, anon, authenticated;

-- a message to one player's open pages; only they may listen (policy below)
create or replace function public.tell(p_to uuid, p_event text, p_payload jsonb default '{}') returns void
language sql security definer set search_path = ''
as $$
  select realtime.send(p_payload, p_event, 'user:' || p_to::text, true)
$$;
revoke all on function public.tell(uuid, text, jsonb) from public, anon, authenticated;

drop policy if exists "hear own messages" on realtime.messages;
create policy "hear own messages" on realtime.messages
  for select to authenticated using (extension = 'broadcast' and (select realtime.topic()) = 'user:' || (select auth.uid())::text);

-- ask by id (met in a room) or by friend code. 'asked', 'friends' (they had asked too), 'unknown', 'self' or 'full'
create or replace function public.friend_ask(p_id uuid default null, p_code text default null) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  you uuid;
  f public.friends;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select id into you from public.profiles where case when p_id is not null then id = p_id else code = upper(btrim(p_code)) end;
  if you is null then
    return 'unknown';
  end if;
  if you = me then
    return 'self';
  end if;
  -- one request of a player after the other, or the limit could be passed by asking many at once
  perform 1 from public.profiles where id = me for update;
  if (select count(*) from public.friends where asked_by = me and not accepted and since > now() - interval '30 days') >= 30
    or (select count(*) from public.friends where me in (a, b) and accepted) >= 200 then
    return 'full';
  end if;
  insert into public.friends (a, b, asked_by) values (least(me, you), greatest(me, you), me) on conflict (a, b) do nothing returning * into f;
  if f.link is not null then
    perform public.tell(you, 'friends');
    return 'asked';
  end if;
  select * into f from public.friends where a = least(me, you) and b = greatest(me, you) for update;
  if f.accepted then
    return 'friends';
  end if;
  if f.asked_by = you then
    update public.friends set accepted = true, declined = false, since = now() where link = f.link;
    perform public.tell(you, 'friends');
    return 'friends';
  end if;
  return 'asked';
end;
$$;

-- yes or no to a request; no also takes back an own request and ends a friendship
create or replace function public.friend_answer(p_link uuid, p_yes boolean) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  f public.friends;
  you uuid;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into f from public.friends where link = p_link and me in (a, b) for update;
  if not found then
    return;
  end if;
  you := case when f.a = me then f.b else f.a end;
  if f.accepted then
    if p_yes then
      return;
    end if;
    delete from public.friends where link = f.link;
  elsif f.asked_by = me then
    -- their own request cannot be said yes to, and one that was turned down stays
    if p_yes or f.declined then
      return;
    end if;
    delete from public.friends where link = f.link;
  elsif p_yes then
    update public.friends set accepted = true, declined = false, since = now() where link = f.link;
  else
    update public.friends set declined = true where link = f.link;
    return;
  end if;
  perform public.tell(you, 'friends');
end;
$$;

-- everything the friends panel shows: my code, my friends with the lobby they wait in, open requests both ways
create or replace function public.friends_list() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'code', (select code from public.profiles where id = auth.uid()),
    'list', coalesce((
      select jsonb_agg(jsonb_build_object(
        'link', f.link,
        'state', case when f.accepted then 'friend' when f.asked_by = auth.uid() then 'out' else 'in' end,
        'id', case when f.accepted or f.asked_by <> auth.uid() then p.id end,
        'name', p.name, 'avatar', p.avatar, 'color', p.color, 'title', p.title,
        'room', case when f.accepted and r.user_id is not null then jsonb_build_object('code', r.code, 'game', r.game) end
      ) order by p.name, f.link)
      from public.friends f
      join public.profiles p on p.id = case when f.a = auth.uid() then f.b else f.a end
      left join public.friend_rooms r on r.user_id = p.id and r.at > now() - interval '150 seconds'
      where auth.uid() in (f.a, f.b) and not f.declined
    ), '[]')
  )
$$;

-- I wait in this lobby (said again every minute), or nowhere any more
create or replace function public.friend_here(p_code text default null, p_game text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
  old public.friend_rooms;
  you uuid;
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  select * into old from public.friend_rooms where user_id = me for update;
  if p_code is null then
    delete from public.friend_rooms where user_id = me;
    if old.user_id is null then
      return;
    end if;
  else
    insert into public.friend_rooms (user_id, code, game) values (me, p_code, p_game)
      on conflict (user_id) do update set code = excluded.code, game = excluded.game, at = now();
    if old.code = p_code and old.game = p_game and old.at > now() - interval '150 seconds' then
      return;
    end if;
  end if;
  for you in select case when a = me then b else a end from public.friends where me in (a, b) and accepted loop
    perform public.tell(you, 'friends');
  end loop;
end;
$$;

-- "come and play": at most every ten seconds to the same friend. false: too soon, or not a friend
create or replace function public.friend_invite(p_id uuid, p_code text, p_game text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'not signed in';
  end if;
  if p_code !~ '^[A-Z]{4}$' or char_length(p_game) not between 1 and 16 or p_code is null or p_game is null then
    raise exception 'bad room';
  end if;
  update public.friends set a_invited = case when a = me then now() else a_invited end, b_invited = case when b = me then now() else b_invited end
    where a = least(me, p_id) and b = greatest(me, p_id) and accepted
      and coalesce(case when a = me then a_invited else b_invited end, '-infinity') < now() - interval '10 seconds';
  if not found then
    return false;
  end if;
  perform public.tell(p_id, 'invite', (
    select jsonb_build_object('id', id, 'name', name, 'avatar', avatar, 'color', color, 'code', p_code, 'game', p_game) from public.profiles where id = me
  ));
  return true;
end;
$$;

-- a player's card and stage: who they are, what they have played, and how we stand against each other
create or replace function public.profile_card(p_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  with theirs as materialized (select * from public.places_of(p_id)),
  mine as materialized (select * from public.places_of(auth.uid()) where p_id <> auth.uid()),
  rel as (select * from public.friends where a = least(p_id, auth.uid()) and b = greatest(p_id, auth.uid()))
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'avatar', p.avatar, 'color', p.color, 'title', p.title,
    'state', case when p.id = auth.uid() then 'me' else coalesce((select case when accepted then 'friend' when asked_by = auth.uid() then 'out' when declined then 'none' else 'in' end from rel), 'none') end,
    'link', (select link from rel where not declined),
    'games', coalesce((select jsonb_agg(jsonb_build_object('game', g.game, 'played', g.played, 'won', g.won) order by g.played desc, g.game)
      from (select game, count(*) played, count(*) filter (where place = 1) won from theirs where game is not null group by game) g), '[]'),
    'played', (select count(*) from theirs),
    'won', (select count(*) from theirs where place = 1),
    -- wins in a row, counted back from the newest match
    'streak', (select count(*) from theirs where at > coalesce((select max(at) from theirs where place > 1), '-infinity')),
    'duel', (select jsonb_build_object('played', count(*), 'me', count(*) filter (where m.place < t.place), 'you', count(*) filter (where t.place < m.place)) from theirs t join mine m using (match))
  )
  from public.profiles p where p.id = p_id and auth.uid() is not null
$$;

revoke all on function public.friend_ask(uuid, text), public.friend_answer(uuid, boolean), public.friends_list(), public.friend_here(text, text), public.friend_invite(uuid, text, text), public.profile_card(uuid) from public, anon;
grant execute on function public.friend_ask(uuid, text), public.friend_answer(uuid, boolean), public.friends_list(), public.friend_here(text, text), public.friend_invite(uuid, text, text), public.profile_card(uuid) to authenticated;
