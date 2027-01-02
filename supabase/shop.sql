-- Shop: figures, colours and dice skins for the profile. Run once in the Supabase dashboard after
-- accounts.sql: SQL Editor -> paste -> Run. Safe to run again.
--
-- The browser never sends a price and never writes coins or purchases. buy_item() looks the price up here,
-- takes the coins and records the purchase in one transaction, so nobody pays twice and nobody gets it for free.
-- A bought item stays: purchases has no delete rule for the browser and a profile can only wear what it owns.

create table if not exists public.shop_items (
  kind text not null check (kind in ('avatar', 'color', 'dice')),
  idx smallint not null check (idx >= 0),
  price integer not null check (price >= 0), -- 0: a present, fetched the same way as a purchase
  primary key (kind, idx)
);
alter table public.shop_items enable row level security;
revoke all on table public.shop_items from public, anon, authenticated;

-- databases made while there were only figures, or nothing was given away
alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items add constraint shop_items_kind_check check (kind in ('avatar', 'color', 'dice'));
alter table public.shop_items drop constraint if exists shop_items_price_check;
alter table public.shop_items add constraint shop_items_price_check check (price >= 0);

-- the same indexes and prices as client/src/ui/profile/avatars.tsx (checked by a test there)
insert into public.shop_items (kind, idx, price) values
  ('avatar', 7, 100), ('avatar', 8, 100), ('avatar', 9, 250), ('avatar', 11, 100), ('avatar', 12, 100), ('avatar', 13, 250), ('avatar', 14, 500), ('avatar', 15, 100),
  ('avatar', 16, 100), ('avatar', 17, 250), ('avatar', 18, 500), ('avatar', 19, 100), ('avatar', 20, 100), ('avatar', 21, 250), ('avatar', 22, 500), ('avatar', 23, 100),
  ('avatar', 24, 100), ('avatar', 25, 250), ('avatar', 26, 500), ('avatar', 27, 100), ('avatar', 28, 100), ('avatar', 29, 250), ('avatar', 30, 500), ('avatar', 31, 100),
  ('avatar', 32, 100), ('avatar', 33, 250), ('avatar', 34, 500), ('avatar', 35, 100), ('avatar', 36, 100), ('avatar', 37, 250), ('avatar', 38, 500), ('avatar', 39, 100),
  ('avatar', 40, 100), ('avatar', 41, 250), ('avatar', 42, 500), ('avatar', 43, 100), ('avatar', 44, 100), ('avatar', 45, 250), ('avatar', 46, 500), ('avatar', 51, 100),
  ('avatar', 52, 100), ('avatar', 53, 250), ('avatar', 54, 500), ('avatar', 55, 100), ('avatar', 56, 100), ('avatar', 57, 250), ('avatar', 58, 500), ('avatar', 59, 100),
  ('avatar', 60, 100), ('avatar', 62, 100), ('avatar', 63, 100), ('avatar', 64, 250), ('avatar', 65, 500), ('avatar', 66, 100), ('avatar', 67, 100), ('avatar', 68, 250),
  ('avatar', 72, 100), ('avatar', 73, 100), ('avatar', 74, 100), ('avatar', 75, 100), ('avatar', 76, 100), ('avatar', 77, 100), ('avatar', 78, 250), ('avatar', 79, 250),
  ('avatar', 80, 250), ('avatar', 81, 250), ('avatar', 82, 250), ('avatar', 83, 250), ('avatar', 84, 500), ('avatar', 85, 500), ('avatar', 86, 500), ('avatar', 87, 1000),
  ('avatar', 88, 100), ('avatar', 89, 100), ('avatar', 90, 250), ('avatar', 91, 500), ('avatar', 94, 250), ('avatar', 95, 250), ('avatar', 96, 500), ('avatar', 97, 500),
  ('avatar', 98, 500), ('avatar', 99, 250), ('avatar', 100, 250), ('avatar', 101, 100), ('avatar', 102, 100), ('avatar', 103, 100), ('avatar', 106, 100), ('avatar', 107, 100),
  ('avatar', 108, 250), ('avatar', 109, 500), ('avatar', 110, 100), ('avatar', 111, 100), ('avatar', 112, 100), ('avatar', 113, 100), ('avatar', 114, 250), ('avatar', 115, 250),
  ('avatar', 116, 500), ('avatar', 117, 500), ('avatar', 118, 100), ('avatar', 119, 100), ('avatar', 120, 100), ('avatar', 121, 250), ('avatar', 122, 250), ('avatar', 123, 250),
  ('avatar', 124, 500), ('avatar', 125, 500),
  ('avatar', 128, 100), ('avatar', 129, 250), ('avatar', 130, 500), ('avatar', 131, 500),
  ('avatar', 132, 250)
  on conflict (kind, idx) do update set price = excluded.price;
insert into public.shop_items (kind, idx, price) values
  ('color', 8, 50), ('color', 9, 50), ('color', 10, 50), ('color', 11, 50), ('color', 12, 50), ('color', 13, 50), ('color', 14, 50), ('color', 15, 50),
  ('color', 16, 50), ('color', 17, 50), ('color', 18, 50), ('color', 19, 50), ('color', 20, 50), ('color', 21, 50), ('color', 22, 50), ('color', 23, 50),
  ('color', 24, 50), ('color', 25, 50), ('color', 26, 50)
  on conflict (kind, idx) do update set price = excluded.price;

-- dice skins (client/src/ui/profile/dice.ts): 1 is the welcome present for every account
insert into public.shop_items (kind, idx, price) values
  ('dice', 1, 0), ('dice', 2, 250), ('dice', 3, 250), ('dice', 4, 500), ('dice', 5, 500),
  ('dice', 6, 100), ('dice', 7, 100), ('dice', 8, 250), ('dice', 9, 250), ('dice', 10, 500)
  on conflict (kind, idx) do update set price = excluded.price;

create table if not exists public.purchases (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null,
  idx smallint not null,
  price integer not null,
  bought_at timestamptz not null default now(),
  primary key (user_id, kind, idx),
  foreign key (kind, idx) references public.shop_items (kind, idx)
);
alter table public.purchases enable row level security;
revoke all on table public.purchases from public, anon, authenticated;
grant select on table public.purchases to authenticated;

drop policy if exists "read own purchases" on public.purchases;
create policy "read own purchases" on public.purchases
  for select to authenticated using ((select auth.uid()) = user_id);

-- buy one item; returns the coins left. Buying what you own again costs nothing.
create or replace function public.buy_item(p_kind text, p_idx integer) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  cost integer;
  left_coins integer;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  select price into cost from public.shop_items where kind = p_kind and idx = p_idx;
  if cost is null then
    raise exception 'not for sale';
  end if;
  -- the profile row is locked first: two buys at once are handled one after the other
  select coins into left_coins from public.profiles where id = uid for update;
  if not found then
    raise exception 'no profile';
  end if;
  if exists (select 1 from public.purchases where user_id = uid and kind = p_kind and idx = p_idx) then
    return left_coins;
  end if;
  if left_coins < cost then
    raise exception 'not enough coins';
  end if;
  update public.profiles set coins = coins - cost where id = uid returning coins into left_coins;
  insert into public.purchases (user_id, kind, idx, price) values (uid, p_kind, p_idx, cost);
  return left_coins;
end;
$$;

revoke all on function public.buy_item(text, integer) from public, anon;
grant execute on function public.buy_item(text, integer) to authenticated;

-- A profile may wear a free figure (the animals 0-5, Lumo 6, the knight 61, three Donnerbalken heads 69-71, two Krone rulers 92-93, two pilots 104-105, two Ei-Alarm faces 126-127) or one it bought. Until now the
-- column grant let a hand-made request pick any figure from 0 to 31.
create or replace function public.check_avatar() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.avatar is distinct from old.avatar and new.avatar > 6 and new.avatar not in (61, 69, 70, 71, 92, 93, 104, 105, 126, 127)
    and not exists (select 1 from public.purchases where user_id = new.id and kind = 'avatar' and idx = new.avatar) then
    raise exception 'figure not owned';
  end if;
  return new;
end;
$$;
revoke all on function public.check_avatar() from public, anon, authenticated;

drop trigger if exists profiles_check_avatar on public.profiles;
create trigger profiles_check_avatar before update of avatar on public.profiles
  for each row execute function public.check_avatar();

-- The same for colours: the first eight are free, the others have to be bought.
alter table public.profiles drop constraint if exists profiles_color_check;
alter table public.profiles add constraint profiles_color_check check (color between 0 and 26);
create or replace function public.check_color() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.color is distinct from old.color and new.color > 7
    and not exists (select 1 from public.purchases where user_id = new.id and kind = 'color' and idx = new.color) then
    raise exception 'colour not owned';
  end if;
  return new;
end;
$$;
revoke all on function public.check_color() from public, anon, authenticated;

drop trigger if exists profiles_check_color on public.profiles;
create trigger profiles_check_color before update of color on public.profiles
  for each row execute function public.check_color();

-- And for dice: 0 is each game's own die, every skin has to be bought or fetched.
create or replace function public.check_dice() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.dice is distinct from old.dice and new.dice > 0
    and not exists (select 1 from public.purchases where user_id = new.id and kind = 'dice' and idx = new.dice) then
    raise exception 'dice not owned';
  end if;
  return new;
end;
$$;
revoke all on function public.check_dice() from public, anon, authenticated;

drop trigger if exists profiles_check_dice on public.profiles;
create trigger profiles_check_dice before update of dice on public.profiles
  for each row execute function public.check_dice();
