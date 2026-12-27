-- Shop (first step: the Mensch ärgere dich nicht figures). Run once in the Supabase dashboard after
-- accounts.sql: SQL Editor -> paste -> Run. Safe to run again.
--
-- The browser never sends a price and never writes coins or purchases. buy_item() looks the price up here,
-- takes the coins and records the purchase in one transaction, so nobody pays twice and nobody gets it for free.
-- A bought item stays: purchases has no delete rule for the browser and a profile can only wear what it owns.

create table if not exists public.shop_items (
  kind text not null check (kind in ('avatar')),
  idx smallint not null check (idx >= 0),
  price integer not null check (price > 0),
  primary key (kind, idx)
);
alter table public.shop_items enable row level security;
revoke all on table public.shop_items from public, anon, authenticated;

-- Mensch figures: the same indexes and prices as client/src/ui/profile/avatars.tsx (checked by a test there)
insert into public.shop_items (kind, idx, price) values ('avatar', 11, 100), ('avatar', 12, 100), ('avatar', 13, 250), ('avatar', 14, 500)
  on conflict (kind, idx) do update set price = excluded.price;

-- Donnerbalken heads and the golden outhouse: not for sale yet (the coins have to be tested first). To open the
-- shop, run these rows without the leading dashes and add 'donnerbalken' to SHOP_SETS in avatars.tsx.
-- insert into public.shop_items (kind, idx, price) values ('avatar', 72, 100), ('avatar', 73, 100), ('avatar', 74, 100), ('avatar', 75, 100), ('avatar', 76, 100), ('avatar', 77, 100), ('avatar', 78, 250), ('avatar', 79, 250), ('avatar', 80, 250), ('avatar', 81, 250), ('avatar', 82, 250), ('avatar', 83, 250), ('avatar', 84, 500), ('avatar', 85, 500), ('avatar', 86, 500), ('avatar', 87, 1000)
--   on conflict (kind, idx) do update set price = excluded.price;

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

-- A profile may wear a free figure (the animals 0-5, Lumo 6, the knight 61, three Donnerbalken heads 69-71, two Krone rulers 92-93, two pilots 104-105) or one it bought. Until now the
-- column grant let a hand-made request pick any figure from 0 to 31.
create or replace function public.check_avatar() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.avatar is distinct from old.avatar and new.avatar > 6 and new.avatar not in (61, 69, 70, 71, 92, 93, 104, 105)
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
