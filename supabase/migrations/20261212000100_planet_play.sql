-- rollback: Preserve a verified backup of planet items and traces before dropping these tables and functions.
-- The couple row serializes every surface edit, including future plot creation.
create table public.planet_catalog (
  asset_id text primary key,
  category text not null,
  radius double precision not null check (radius > 0 and radius <= 3.2),
  interaction text check (interaction in ('sit', 'toggle', 'open', 'tend')),
  seats integer not null default 0 check (seats between 0 and 2)
);
insert into public.planet_catalog values
  ('tree_round','nature',0.50,'tend',0), ('bush_round','nature',0.35,'tend',0),
  ('flower_tulip','nature',0.20,'tend',0), ('bench','furniture',0.50,'sit',2),
  ('chair','furniture',0.35,'sit',1), ('lamp_floor','furniture',0.30,'toggle',0),
  ('tent','buildings',0.65,'open',0), ('mailbox','buildings',0.30,'open',0);

-- Objects use a conservative placeholder footprint until catalog models supply measured bounds.
insert into public.planet_catalog values
  ('tree_pine','nature',0.40,'tend',0),
  ('tree_blossom','nature',0.40,'tend',0),
  ('bush_flower','nature',0.40,'tend',0),
  ('flower_daisy','nature',0.40,'tend',0),
  ('flower_patch','nature',0.40,'tend',0),
  ('rock_round','nature',0.40,null,0),
  ('rock_stack','nature',0.40,null,0),
  ('mushroom_red','nature',0.40,null,0),
  ('mushroom_cluster','nature',0.40,null,0),
  ('grass_tuft','nature',0.40,'tend',0),
  ('stump','nature',0.40,null,0),
  ('table_round','furniture',0.40,null,0),
  ('street_lamp','furniture',0.40,'toggle',0),
  ('swing','furniture',0.40,null,0),
  ('picnic_mat','furniture',0.40,null,0),
  ('hammock','furniture',0.40,null,0),
  ('parasol','furniture',0.40,null,0),
  ('sofa','furniture',0.40,'sit',2),
  ('campfire','furniture',0.40,'toggle',0),
  ('house_small','buildings',0.40,'open',0),
  ('house_dome','buildings',0.40,'open',0),
  ('fence','buildings',0.40,null,0),
  ('signpost','buildings',0.40,null,0),
  ('lighthouse','buildings',0.40,null,0),
  ('windmill','buildings',0.40,null,0),
  ('well','buildings',0.40,null,0),
  ('bridge','buildings',0.40,null,0),
  ('fountain','buildings',0.40,'toggle',0),
  ('cake','food',0.40,null,0),
  ('cupcake','food',0.40,null,0),
  ('mug','food',0.40,null,0),
  ('gift_box','food',0.40,null,0),
  ('balloon_trio','food',0.40,null,0),
  ('ice_cream','food',0.40,null,0),
  ('donut','food',0.40,null,0),
  ('macaron_stack','food',0.40,null,0),
  ('teapot','food',0.40,null,0),
  ('lollipop','food',0.40,null,0),
  ('heart_sign','couple',0.40,null,0),
  ('photo_frame','couple',0.40,null,0),
  ('star_lamp','couple',0.40,'toggle',0),
  ('letter_box','couple',0.40,'open',0),
  ('ring_box','couple',0.40,null,0),
  ('couple_bench','couple',0.40,'sit',2),
  ('heart_arch','couple',0.40,null,0),
  ('love_lock','couple',0.40,null,0),
  ('heart_flag','couple',0.40,null,0),
  ('love_tree','couple',0.40,'tend',0),
  ('bouquet','couple',0.40,'tend',0),
  ('heart_balloon','couple',0.40,null,0);

create function public.planet_valid_position(value double precision[]) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(array_ndims(value) = 1 and array_lower(value, 1) = 1 and array_length(value, 1) = 3 and
    value[1] between -1 and 1 and value[2] between -1 and 1 and value[3] between -1 and 1 and
    abs(value[1]*value[1] + value[2]*value[2] + value[3]*value[3] - 1) < 0.0002, false);
$$;
revoke all on function public.planet_valid_position(double precision[]) from public, anon, authenticated;

create table public.planet_item (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_space(id) on delete cascade,
  asset_id text not null references public.planet_catalog(asset_id),
  acquisition_id uuid,
  unique (space_id, acquisition_id),
  position double precision[],
  yaw integer not null default 0 check (yaw between 0 and 315 and yaw % 45 = 0),
  version integer not null default 1 check (version > 0),
  reserved_by uuid,
  reservation_token uuid,
  reserved_until timestamptz,
  enabled boolean not null default false,
  check ((reserved_by is null and reservation_token is null and reserved_until is null) or
         (reserved_by is not null and reservation_token is not null and reserved_until is not null)),
  check (position is null or public.planet_valid_position(position))
);
create index planet_item_space on public.planet_item(space_id);
-- Farm inserts/removes these in the same transaction as its plot and after locking couple_space.
create table public.planet_surface_plot (
  id uuid primary key,
  space_id uuid not null references public.couple_space(id) on delete cascade,
  position double precision[] not null,
  radius double precision not null check (radius > 0 and radius <= 3.2),
  check (public.planet_valid_position(position))
);
create table public.planet_progress (
  space_id uuid primary key references public.couple_space(id) on delete cascade,
  max_level integer not null default 1 check (max_level between 1 and 4)
);
alter table public.planet_progress enable row level security;
create policy planet_progress_read on public.planet_progress for select to authenticated using (public.is_space_member(space_id));
create table public.planet_initialized (space_id uuid primary key references public.couple_space(id) on delete cascade);
create table public.planet_trace (
  id bigint generated always as identity primary key,
  space_id uuid not null references public.couple_space(id) on delete cascade,
  item_id uuid not null references public.planet_item(id) on delete cascade,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  created_at timestamptz not null default now()
);
alter table public.planet_catalog enable row level security;
alter table public.planet_item enable row level security;
alter table public.planet_surface_plot enable row level security;
alter table public.planet_initialized enable row level security;
alter table public.planet_trace enable row level security;
create policy planet_catalog_read on public.planet_catalog for select to authenticated using (true);
create policy planet_item_read on public.planet_item for select to authenticated using (public.is_space_member(space_id));
create policy planet_plot_read on public.planet_surface_plot for select to authenticated using (public.is_space_member(space_id));
create policy planet_trace_read on public.planet_trace for select to authenticated using (public.is_space_member(space_id));

create function public.planet_lock(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_space_member(target) then raise exception 'FORBIDDEN'; end if;
  perform 1 from public.couple_space where id=target and status='active' for update;
  if not found then raise exception 'FORBIDDEN'; end if;
end $$;

create function public.planet_initialize(target uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  insert into public.planet_progress(space_id,max_level)
    select id, case when greatest(0,(now() at time zone time_zone)::date-anniversary_date)>=730 then 4 when greatest(0,(now() at time zone time_zone)::date-anniversary_date)>=365 then 3 when greatest(0,(now() at time zone time_zone)::date-anniversary_date)>=100 then 2 else 1 end from public.couple_space where id=target
    on conflict (space_id) do update set max_level=greatest(public.planet_progress.max_level, excluded.max_level);
  insert into public.planet_initialized values (target) on conflict do nothing;
  if found then
    insert into public.planet_item(space_id, asset_id)
      select target, asset_id from public.planet_catalog where asset_id in ('tree_round','bush_round','flower_tulip','bench','chair','lamp_floor','tent','mailbox');
  end if;
end $$;

create function public.planet_reserve(target uuid, item uuid, expected_version integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare current_item public.planet_item%rowtype; token uuid := gen_random_uuid();
begin
  perform public.planet_lock(target);
  select * into current_item from public.planet_item where id=item and space_id=target for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if current_item.version <> expected_version then raise exception 'VERSION_CONFLICT'; end if;
  if current_item.reserved_until > now() then raise exception 'IN_USE'; end if;
  update public.planet_item set reserved_by=auth.uid(), reservation_token=token, reserved_until=now()+interval '90 seconds' where id=item;
  perform public.notify_space(target, 'planet', jsonb_build_object('itemId',item));
  return jsonb_build_object('token', token, 'expiresAt', now()+interval '90 seconds');
end $$;

-- Farm and objects use this after taking the same couple-space lock. Do not grant to clients.
create function public.planet_surface_available(target uuid, candidate_position double precision[], candidate_radius double precision, except_item uuid, except_plot uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not public.planet_valid_position(candidate_position) or candidate_radius is null or candidate_radius <= 0 or candidate_radius > 3.2 then raise exception 'INVALID_PLACEMENT'; end if;
  perform 1 from public.couple_space where id=target and status='active' for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  return not exists (
    select 1 from (
      select i.position, c.radius from public.planet_item i join public.planet_catalog c on c.asset_id=i.asset_id where i.space_id=target and i.position is not null and i.id is distinct from except_item
      union all select p.position, p.radius from public.planet_surface_plot p where p.space_id=target and p.id is distinct from except_plot
    ) as other where 3.2 * acos(greatest(-1.0, least(1.0, candidate_position[1]*other.position[1]+candidate_position[2]*other.position[2]+candidate_position[3]*other.position[3]))) < candidate_radius + other.radius + 0.12
  );
end $$;
revoke all on function public.planet_surface_available(uuid,double precision[],double precision,uuid,uuid) from public, anon, authenticated;
grant execute on function public.planet_surface_available(uuid,double precision[],double precision,uuid,uuid) to service_role;

-- Call only inside the successful purchase transaction, with its stable request ID.
create function public.planet_acquire_item(target uuid, asset text, purchase_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare existing public.planet_item%rowtype; created uuid;
begin
  if purchase_id is null then raise exception 'INVALID_REQUEST'; end if;
  perform 1 from public.couple_space where id=target and status='active' for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  select * into existing from public.planet_item where space_id=target and acquisition_id=purchase_id;
  if found then
    if existing.asset_id <> asset then raise exception 'IDEMPOTENCY_CONFLICT'; end if;
    return existing.id;
  end if;
  insert into public.planet_item(space_id,asset_id,acquisition_id) values(target,asset,purchase_id) returning id into created;
  perform public.notify_space(target, 'planet', jsonb_build_object('itemId',created));
  return created;
end $$;
revoke all on function public.planet_acquire_item(uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.planet_acquire_item(uuid,text,uuid) to service_role;

create function public.planet_edit(target uuid, item uuid, token uuid, expected_version integer, new_position double precision[], new_yaw integer) returns void
language plpgsql security definer set search_path = '' as $$
declare current_item public.planet_item%rowtype; item_radius double precision; max_items integer; days integer;
begin
  perform public.planet_lock(target);
  select * into current_item from public.planet_item where id=item and space_id=target for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if current_item.version <> expected_version then raise exception 'VERSION_CONFLICT'; end if;
  if current_item.reserved_by is distinct from auth.uid() or current_item.reservation_token is distinct from token or current_item.reserved_until <= now() then raise exception 'RESERVATION_EXPIRED'; end if;
  if new_yaw is null or new_yaw not between 0 and 315 or new_yaw % 45 <> 0 then raise exception 'INVALID_PLACEMENT'; end if;
  if new_position is not null then
    if not public.planet_valid_position(new_position) then raise exception 'INVALID_PLACEMENT'; end if;
    select greatest(0, (now() at time zone time_zone)::date - anniversary_date) into days from public.couple_space where id=target;
    max_items := case greatest(case when days >= 730 then 4 when days >= 365 then 3 when days >= 100 then 2 else 1 end, coalesce((select max_level from public.planet_progress where space_id=target),1)) when 4 then 10 when 3 then 8 when 2 then 6 else 4 end;
    if current_item.position is null and (select count(*) from public.planet_item where space_id=target and position is not null) >= max_items then raise exception 'CAPACITY'; end if;
    select radius into item_radius from public.planet_catalog where asset_id=current_item.asset_id;
    if not public.planet_surface_available(target, new_position, item_radius, item, null) then raise exception 'OVERLAP'; end if;
  end if;
  delete from public.planet_seat where item_id=item;
  update public.planet_item set position=new_position, yaw=new_yaw, version=version+1, reserved_by=null, reservation_token=null, reserved_until=null where id=item;
  insert into public.planet_trace(space_id,item_id,actor,action) values(target,item,auth.uid(),case when new_position is null then 'store' else 'place' end);
  delete from public.planet_trace where space_id=target and id not in (select id from public.planet_trace where space_id=target order by id desc limit 100);
  perform public.notify_space(target, 'planet', jsonb_build_object('itemId',item));
end $$;

create function public.planet_release(target uuid, item uuid, token uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  update public.planet_item set reserved_by=null, reservation_token=null, reserved_until=null where id=item and space_id=target and reserved_by=auth.uid() and reservation_token=token;
  if found then perform public.notify_space(target, 'planet', jsonb_build_object('itemId',item)); end if;
end $$;

revoke all on function public.planet_lock(uuid), public.planet_initialize(uuid), public.planet_reserve(uuid,uuid,integer), public.planet_edit(uuid,uuid,uuid,integer,double precision[],integer), public.planet_release(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.planet_initialize(uuid), public.planet_reserve(uuid,uuid,integer), public.planet_edit(uuid,uuid,uuid,integer,double precision[],integer), public.planet_release(uuid,uuid,uuid) to authenticated;

create table public.planet_seat (
  item_id uuid not null references public.planet_item(id) on delete cascade,
  seat integer not null check (seat in (0, 1)),
  user_id uuid not null,
  expires_at timestamptz not null,
  primary key (item_id, seat)
);
alter table public.planet_seat enable row level security;
create policy planet_seat_read on public.planet_seat for select to authenticated using (
  exists (select 1 from public.planet_item where id=item_id and public.is_space_member(space_id))
);

-- Only the server transaction may grant a seat and write the interaction trace.
create function public.planet_interact(target uuid, item uuid, requested_action text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare current_item public.planet_item%rowtype; kind text; seat_count integer; assigned integer; enabled_now boolean;
begin
  perform public.planet_lock(target);
  select * into current_item from public.planet_item where id=item and space_id=target for update;
  if not found or current_item.position is null then raise exception 'NOT_FOUND'; end if;
  if current_item.reserved_until > now() then raise exception 'IN_USE'; end if;
  select interaction, seats into kind, seat_count from public.planet_catalog where asset_id=current_item.asset_id;
  if requested_action='look' then kind := 'look';
  elsif kind is null or requested_action is distinct from kind then raise exception 'INVALID_ACTION'; end if;
  if kind='sit' then
    delete from public.planet_seat where expires_at <= now() or (user_id=auth.uid() and item_id in (select id from public.planet_item where space_id=target));
    select n into assigned from generate_series(0, seat_count-1) as n where not exists (select 1 from public.planet_seat where item_id=item and seat=n) order by n limit 1;
    if assigned is null then raise exception 'SEATS_FULL'; end if;
    insert into public.planet_seat(item_id,seat,user_id,expires_at) values(item,assigned,auth.uid(),now()+interval '30 seconds');
  elsif kind='toggle' then
    update public.planet_item set enabled=not enabled, version=version+1 where id=item returning enabled into enabled_now;
  end if;
  insert into public.planet_trace(space_id,item_id,actor,action) values(target,item,auth.uid(),kind);
  delete from public.planet_trace where space_id=target and id not in (select id from public.planet_trace where space_id=target order by id desc limit 100);
  perform public.notify_space(target, 'planet', jsonb_build_object('itemId',item));
  return jsonb_build_object('action',kind,'seat',assigned,'enabled',enabled_now);
end $$;
revoke all on function public.planet_interact(uuid,uuid,text) from public, anon, authenticated;
grant execute on function public.planet_interact(uuid,uuid,text) to authenticated;

-- Presence is transient and restricted to members of this one space.
create function public.can_join_planet_topic(topic text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
begin
  if topic !~ '^planet:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then return false; end if;
  return public.is_space_member(substring(topic from 8)::uuid);
end $$;
revoke all on function public.can_join_planet_topic(text) from public, anon;
grant execute on function public.can_join_planet_topic(text) to authenticated;
create policy planet_presence_receive on realtime.messages for select to authenticated
  using (extension = 'presence' and public.can_join_planet_topic(realtime.topic()));
create policy planet_presence_send on realtime.messages for insert to authenticated
  with check (extension = 'presence' and public.can_join_planet_topic(realtime.topic()));

create function public.planet_renew(target uuid, item uuid, token uuid) returns timestamptz
language plpgsql security definer set search_path = '' as $$
declare until_at timestamptz;
begin
  perform public.planet_lock(target);
  update public.planet_item set reserved_until=now()+interval '90 seconds'
    where id=item and space_id=target and reserved_by=auth.uid() and reservation_token=token and reserved_until>now()
    returning reserved_until into until_at;
  if until_at is null then raise exception 'RESERVATION_EXPIRED'; end if;
  perform public.notify_space(target, 'planet', jsonb_build_object('itemId',item));
  return until_at;
end $$;
revoke all on function public.planet_renew(uuid,uuid,uuid) from public, anon, authenticated;
grant execute on function public.planet_renew(uuid,uuid,uuid) to authenticated;

create function public.planet_leave_seat(target uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  delete from public.planet_seat where user_id=auth.uid() and item_id in (select id from public.planet_item where space_id=target);
  if found then perform public.notify_space(target, 'planet', jsonb_build_object('action','stand')); end if;
end $$;
revoke all on function public.planet_leave_seat(uuid) from public, anon, authenticated;
grant execute on function public.planet_leave_seat(uuid) to authenticated;

-- The existing development-only generator produces this one placeholder, never a shop purchase.
insert into public.planet_catalog(asset_id,category,radius,interaction,seats) values ('sample-tree','nature',0.4,'tend',0);
create function public.planet_test_sample(target uuid, request_id uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare created uuid;
begin
  if not public.is_tester() then raise exception 'FORBIDDEN'; end if;
  perform public.planet_lock(target);
  created := public.planet_acquire_item(target, 'sample-tree', request_id);
  return created;
end $$;
revoke all on function public.planet_test_sample(uuid,uuid) from public, anon, authenticated;
grant execute on function public.planet_test_sample(uuid,uuid) to authenticated;

create function public.planet_test_level(target uuid) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_tester() then raise exception 'FORBIDDEN'; end if;
  perform public.planet_lock(target);
  insert into public.planet_progress(space_id,max_level) values(target,4)
    on conflict (space_id) do update set max_level=4;
  perform public.notify_space(target, 'planet', jsonb_build_object('level',4));
  return 4;
end $$;
revoke all on function public.planet_test_level(uuid) from public, anon, authenticated;
grant execute on function public.planet_test_level(uuid) to authenticated;
