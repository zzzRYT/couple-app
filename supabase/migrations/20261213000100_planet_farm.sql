-- rollback: Preserve a verified backup of planet wallets, farm plots, outfits and purchases before dropping these tables and functions;
-- then restore planet_initialize and the planet_catalog radii from 20261212000100_planet_play.sql.
-- V1 farm loop: potatoes are the only currency. The server owns timers, harvest randomness and every balance change.

-- Measured footprints: half the model's footprint diagonal x 0.85, in Aroomi-height units (cpl-v1-asset-rollout ledger).
update public.planet_catalog as c set radius = m.radius from (values
  ('tree_round',0.77),('tree_pine',0.67),('tree_blossom',0.72),('bush_round',0.62),('bush_flower',0.61),('flower_tulip',0.29),
  ('flower_daisy',0.28),('flower_patch',0.56),('rock_round',0.58),('rock_stack',0.45),('mushroom_red',0.74),('mushroom_cluster',0.68),
  ('grass_tuft',0.35),('stump',0.54),('bench',0.53),('chair',0.32),('table_round',0.63),('lamp_floor',0.40),('street_lamp',0.46),
  ('swing',0.81),('picnic_mat',0.72),('hammock',0.83),('parasol',0.88),('sofa',0.67),('campfire',0.65),('tent',0.85),
  ('house_small',0.85),('house_dome',0.78),('mailbox',0.33),('fence',0.68),('signpost',0.38),('lighthouse',0.64),('windmill',0.71),
  ('well',0.65),('bridge',0.98),('fountain',0.89),('cake',0.72),('cupcake',0.41),('mug',0.50),('gift_box',0.42),('balloon_trio',0.55),
  ('ice_cream',0.36),('donut',0.56),('macaron_stack',0.48),('teapot',0.58),('lollipop',0.30),('heart_sign',0.32),('photo_frame',0.40),
  ('star_lamp',0.34),('letter_box',0.42),('ring_box',0.44),('couple_bench',0.53),('heart_arch',0.65),('love_lock',0.36),('heart_flag',0.40),
  ('love_tree',0.57),('bouquet',0.51),('heart_balloon',0.41)
) as m(asset_id, radius) where c.asset_id = m.asset_id;

-- The one price table: retune a tier by editing its rows. Starter objects and the default outfits have no row and are never sold.
create table public.planet_price (
  item text primary key,
  kind text not null check (kind in ('object', 'outfit')),
  potatoes integer not null check (potatoes > 0)
);
insert into public.planet_price(item, kind, potatoes)
  select item, 'object', 12 from unnest(array['tree_pine','bush_flower','flower_daisy','flower_patch','rock_stack','mushroom_red','mushroom_cluster','grass_tuft','stump','table_round','lamp_floor','picnic_mat','campfire','mailbox','fence','signpost','cupcake','mug','gift_box','heart_flag']) as item
  union all select item, 'object', 24 from unnest(array['tree_blossom','street_lamp','swing','hammock','parasol','sofa','house_small','house_dome','well','cake','balloon_trio','ice_cream','donut','teapot','photo_frame','star_lamp','letter_box','bouquet']) as item
  union all select item, 'object', 36 from unnest(array['lighthouse','windmill','bridge','fountain','macaron_stack','lollipop','ring_box','couple_bench','heart_arch','love_lock','love_tree','heart_balloon']) as item
  union all values ('pajama', 'outfit', 24), ('prince', 'outfit', 48);

create table public.planet_wallet (
  space_id uuid primary key references public.couple_space(id) on delete cascade,
  potatoes integer not null default 0 check (potatoes >= 0),
  star_pieces integer not null default 0 check (star_pieces >= 0),
  water_ready_at timestamptz,
  -- The first four plantings ripen in one minute and yield exactly three potatoes each (12 in all).
  onboarding_left integer not null default 4 check (onboarding_left between 0 and 4)
);

-- One row per tilled plot; its surface footprint is the planet_surface_plot row with the same id.
create table public.planet_farm_plot (
  id uuid primary key references public.planet_surface_plot(id) on delete cascade,
  space_id uuid not null references public.couple_space(id) on delete cascade,
  yaw integer not null default 0 check (yaw between 0 and 359),
  planted_at timestamptz,
  ready_at timestamptz,
  watered boolean not null default false,
  onboarding boolean not null default false,
  planted_by uuid references auth.users(id) on delete set null,
  watered_by uuid references auth.users(id) on delete set null,
  check ((planted_at is null) = (ready_at is null))
);
create index planet_farm_plot_space on public.planet_farm_plot(space_id);

create table public.planet_outfit (
  space_id uuid not null references public.couple_space(id) on delete cascade,
  outfit text not null,
  primary key (space_id, outfit)
);
create table public.planet_outfit_worn (
  space_id uuid not null references public.couple_space(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  outfit text not null,
  primary key (space_id, user_id)
);
-- Every balance change made with a client request id; a retry with the same id returns without charging again.
create table public.planet_purchase (
  space_id uuid not null references public.couple_space(id) on delete cascade,
  request_id uuid not null,
  kind text not null check (kind in ('object', 'outfit', 'exchange')),
  item text not null,
  potatoes integer not null,
  created_at timestamptz not null default now(),
  primary key (space_id, request_id)
);

alter table public.planet_price enable row level security;
alter table public.planet_wallet enable row level security;
alter table public.planet_farm_plot enable row level security;
alter table public.planet_outfit enable row level security;
alter table public.planet_outfit_worn enable row level security;
alter table public.planet_purchase enable row level security;
create policy planet_price_read on public.planet_price for select to authenticated using (true);
create policy planet_wallet_read on public.planet_wallet for select to authenticated using (public.is_space_member(space_id));
create policy planet_farm_plot_read on public.planet_farm_plot for select to authenticated using (public.is_space_member(space_id));
create policy planet_outfit_read on public.planet_outfit for select to authenticated using (public.is_space_member(space_id));
create policy planet_outfit_worn_read on public.planet_outfit_worn for select to authenticated using (public.is_space_member(space_id));
create policy planet_purchase_read on public.planet_purchase for select to authenticated using (public.is_space_member(space_id));

-- Captain's starter set; existing spaces keep what they were given.
create or replace function public.planet_initialize(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  insert into public.planet_progress(space_id,max_level)
    select id, case when greatest(0,(now() at time zone time_zone)::date-anniversary_date)>=730 then 4 when greatest(0,(now() at time zone time_zone)::date-anniversary_date)>=365 then 3 when greatest(0,(now() at time zone time_zone)::date-anniversary_date)>=100 then 2 else 1 end from public.couple_space where id=target
    on conflict (space_id) do update set max_level=greatest(public.planet_progress.max_level, excluded.max_level);
  insert into public.planet_initialized values (target) on conflict do nothing;
  if found then
    insert into public.planet_item(space_id, asset_id)
      select target, asset_id from public.planet_catalog where asset_id in ('tree_round','bush_round','flower_tulip','rock_round','bench','chair','tent','heart_sign');
  end if;
  insert into public.planet_wallet(space_id) values (target) on conflict do nothing;
  if found then
    -- Two tilled plots wait on a new planet; the other two of the first four are tilled by hand.
    perform public.planet_farm_insert(target, array[-0.3214, 0.7660, 0.5567]::double precision[], 0);
    perform public.planet_farm_insert(target, array[0.3214, 0.7660, 0.5567]::double precision[], 0);
  end if;
end $$;

-- Takes the couple-space lock from its caller; skips a spot that is already used.
create function public.planet_farm_insert(target uuid, spot double precision[], plot_yaw integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare created uuid := gen_random_uuid();
begin
  if not public.planet_surface_available(target, spot, 0.62, null, null) then return null; end if;
  insert into public.planet_surface_plot(id, space_id, position, radius) values (created, target, spot, 0.62);
  insert into public.planet_farm_plot(id, space_id, yaw) values (created, target, plot_yaw);
  return created;
end $$;

create function public.planet_farm_capacity(target uuid) returns integer
language sql stable security definer set search_path = '' as $$
  select case greatest(
      case when s.days >= 730 then 4 when s.days >= 365 then 3 when s.days >= 100 then 2 else 1 end,
      coalesce((select p.max_level from public.planet_progress p where p.space_id = target), 1))
    when 4 then 10 when 3 then 8 when 2 then 6 else 4 end
  from (select greatest(0, (now() at time zone cs.time_zone)::date - cs.anniversary_date) as days from public.couple_space cs where cs.id = target) s;
$$;

-- Two to four potatoes with equal odds; a bumper harvest (one in ten) adds two. Onboarding plots always give three.
create function public.planet_harvest_yield(count_roll double precision, bumper_roll double precision, onboarding boolean) returns integer
language sql immutable set search_path = '' as $$
  select case when onboarding then 3 else 2 + least(2, floor(greatest(0, count_roll) * 3)::integer) + case when bumper_roll < 0.1 then 2 else 0 end end;
$$;

create function public.planet_farm_till(target uuid, new_position double precision[], new_yaw integer) returns uuid
language plpgsql security definer set search_path = '' as $$
declare created uuid;
begin
  perform public.planet_lock(target);
  if not public.planet_valid_position(new_position) or new_yaw is null or new_yaw not between 0 and 359 then raise exception 'INVALID_PLACEMENT'; end if;
  if (select count(*) from public.planet_farm_plot f where f.space_id = target) >= public.planet_farm_capacity(target) then raise exception 'PLOT_CAPACITY'; end if;
  created := public.planet_farm_insert(target, new_position, new_yaw);
  if created is null then raise exception 'OVERLAP'; end if;
  perform public.notify_space(target, 'planet', jsonb_build_object('plotId', created));
  return created;
end $$;

create function public.planet_farm_plant(target uuid, plot uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare quick boolean; ripe timestamptz;
begin
  perform public.planet_lock(target);
  perform 1 from public.planet_farm_plot f where f.id = plot and f.space_id = target and f.planted_at is null for update;
  if not found then raise exception 'PLOT_BUSY'; end if;
  update public.planet_wallet w set onboarding_left = w.onboarding_left - 1 where w.space_id = target and w.onboarding_left > 0;
  quick := found;
  ripe := now() + case when quick then interval '1 minute' else interval '2 hours' end;
  update public.planet_farm_plot f set planted_at = now(), ready_at = ripe, watered = false, watered_by = null, onboarding = quick, planted_by = auth.uid() where f.id = plot;
  perform public.notify_space(target, 'planet', jsonb_build_object('plotId', plot));
  return ripe;
end $$;

-- Watering covers every growing plot once and starts the planet-wide two-hour cooldown.
create function public.planet_farm_water(target uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare cooldown timestamptz; watered_count integer;
begin
  perform public.planet_lock(target);
  select w.water_ready_at into cooldown from public.planet_wallet w where w.space_id = target for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if cooldown > now() then raise exception 'WATER_COOLDOWN'; end if;
  update public.planet_farm_plot f set ready_at = f.ready_at - (f.ready_at - f.planted_at) * 0.25, watered = true, watered_by = auth.uid()
    where f.space_id = target and f.planted_at is not null and f.ready_at > now() and not f.watered;
  get diagnostics watered_count = row_count;
  if watered_count = 0 then raise exception 'NOTHING_TO_WATER'; end if;
  update public.planet_wallet w set water_ready_at = now() + interval '2 hours' where w.space_id = target;
  perform public.notify_space(target, 'planet', jsonb_build_object('water', watered_count));
  return watered_count;
end $$;

create function public.planet_farm_harvest(target uuid, plot uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare first_harvest boolean; bumper_roll double precision := random(); gained integer;
begin
  perform public.planet_lock(target);
  select f.onboarding into first_harvest from public.planet_farm_plot f where f.id = plot and f.space_id = target and f.ready_at <= now() for update;
  if not found then raise exception 'NOT_READY'; end if;
  gained := public.planet_harvest_yield(random(), bumper_roll, first_harvest);
  update public.planet_wallet w set potatoes = w.potatoes + gained where w.space_id = target;
  update public.planet_farm_plot f set planted_at = null, ready_at = null, watered = false, watered_by = null, onboarding = false, planted_by = null where f.id = plot;
  perform public.notify_space(target, 'planet', jsonb_build_object('plotId', plot));
  return jsonb_build_object('potatoes', gained, 'bumper', not first_harvest and bumper_roll < 0.1);
end $$;

-- Only an empty plot can be cleared; tilling again is free.
create function public.planet_farm_clear(target uuid, plot uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  perform 1 from public.planet_farm_plot f where f.id = plot and f.space_id = target and f.planted_at is null for update;
  if not found then raise exception 'PLOT_BUSY'; end if;
  delete from public.planet_surface_plot p where p.id = plot;
  perform public.notify_space(target, 'planet', jsonb_build_object('plotId', plot));
end $$;

-- Debits potatoes and grants the object in one transaction; a retried request returns the same instance without charging again.
create function public.planet_shop_buy(target uuid, asset text, request_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare prior public.planet_purchase%rowtype; price integer;
begin
  perform public.planet_lock(target);
  if request_id is null then raise exception 'INVALID_REQUEST'; end if;
  select * into prior from public.planet_purchase p where p.space_id = target and p.request_id = planet_shop_buy.request_id;
  if found then
    if prior.kind <> 'object' or prior.item <> asset then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return public.planet_acquire_item(target, asset, request_id);
  end if;
  select pr.potatoes into price from public.planet_price pr where pr.item = asset and pr.kind = 'object';
  if not found then raise exception 'NOT_FOR_SALE'; end if;
  if exists (select 1 from public.planet_item i where i.space_id = target and i.asset_id = asset) then raise exception 'ALREADY_OWNED'; end if;
  update public.planet_wallet w set potatoes = w.potatoes - price where w.space_id = target and w.potatoes >= price;
  if not found then raise exception 'INSUFFICIENT'; end if;
  insert into public.planet_purchase(space_id, request_id, kind, item, potatoes) values (target, request_id, 'object', asset, -price);
  return public.planet_acquire_item(target, asset, request_id);
end $$;

create function public.planet_outfit_buy(target uuid, outfit text, request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare prior public.planet_purchase%rowtype; price integer;
begin
  perform public.planet_lock(target);
  if request_id is null then raise exception 'INVALID_REQUEST'; end if;
  select * into prior from public.planet_purchase p where p.space_id = target and p.request_id = planet_outfit_buy.request_id;
  if found then
    if prior.kind <> 'outfit' or prior.item <> outfit then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return;
  end if;
  select pr.potatoes into price from public.planet_price pr where pr.item = outfit and pr.kind = 'outfit';
  if not found then raise exception 'NOT_FOR_SALE'; end if;
  if exists (select 1 from public.planet_outfit o where o.space_id = target and o.outfit = planet_outfit_buy.outfit) then raise exception 'ALREADY_OWNED'; end if;
  update public.planet_wallet w set potatoes = w.potatoes - price where w.space_id = target and w.potatoes >= price;
  if not found then raise exception 'INSUFFICIENT'; end if;
  insert into public.planet_purchase(space_id, request_id, kind, item, potatoes) values (target, request_id, 'outfit', outfit, -price);
  insert into public.planet_outfit(space_id, outfit) values (target, outfit);
  perform public.notify_space(target, 'planet', jsonb_build_object('outfit', outfit));
end $$;

-- Each partner dresses their own Aroomi from the outfits the couple owns.
create function public.planet_outfit_wear(target uuid, outfit text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  if outfit is null or (outfit not in ('scarf', 'none') and not exists (select 1 from public.planet_outfit o where o.space_id = target and o.outfit = planet_outfit_wear.outfit)) then raise exception 'NOT_OWNED'; end if;
  insert into public.planet_outfit_worn(space_id, user_id, outfit) values (target, auth.uid(), outfit)
    on conflict (space_id, user_id) do update set outfit = excluded.outfit;
  perform public.notify_space(target, 'planet', jsonb_build_object('outfit', outfit));
end $$;

-- One star piece becomes 30 potatoes; there is no way back.
create function public.planet_star_exchange(target uuid, pieces integer, request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  if request_id is null or pieces is null or pieces < 1 then raise exception 'INVALID_REQUEST'; end if;
  if exists (select 1 from public.planet_purchase p where p.space_id = target and p.request_id = planet_star_exchange.request_id) then return; end if;
  update public.planet_wallet w set star_pieces = w.star_pieces - pieces, potatoes = w.potatoes + 30 * pieces where w.space_id = target and w.star_pieces >= pieces;
  if not found then raise exception 'INSUFFICIENT'; end if;
  insert into public.planet_purchase(space_id, request_id, kind, item, potatoes) values (target, request_id, 'exchange', 'star_piece', 30 * pieces);
  perform public.notify_space(target, 'planet', jsonb_build_object('exchange', pieces));
end $$;

-- V1 has no way to earn star pieces yet; testers grant one to try the exchange.
create function public.planet_test_star(target uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare total integer;
begin
  if not public.is_tester() then raise exception 'FORBIDDEN'; end if;
  perform public.planet_lock(target);
  update public.planet_wallet w set star_pieces = w.star_pieces + 1 where w.space_id = target returning w.star_pieces into total;
  perform public.notify_space(target, 'planet', jsonb_build_object('stars', total));
  return total;
end $$;

revoke all on function public.planet_farm_insert(uuid,double precision[],integer), public.planet_farm_capacity(uuid), public.planet_harvest_yield(double precision,double precision,boolean) from public, anon, authenticated;
revoke all on function public.planet_farm_till(uuid,double precision[],integer), public.planet_farm_plant(uuid,uuid), public.planet_farm_water(uuid),
  public.planet_farm_harvest(uuid,uuid), public.planet_farm_clear(uuid,uuid), public.planet_shop_buy(uuid,text,uuid), public.planet_outfit_buy(uuid,text,uuid),
  public.planet_outfit_wear(uuid,text), public.planet_star_exchange(uuid,integer,uuid), public.planet_test_star(uuid) from public, anon, authenticated;
grant execute on function public.planet_farm_till(uuid,double precision[],integer), public.planet_farm_plant(uuid,uuid), public.planet_farm_water(uuid),
  public.planet_farm_harvest(uuid,uuid), public.planet_farm_clear(uuid,uuid), public.planet_shop_buy(uuid,text,uuid), public.planet_outfit_buy(uuid,text,uuid),
  public.planet_outfit_wear(uuid,text), public.planet_star_exchange(uuid,integer,uuid), public.planet_test_star(uuid) to authenticated;
