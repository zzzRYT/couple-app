-- rollback: Drop public.planet_starter_backfill() and restore the six radii from 20261213000100_planet_farm.sql.
-- Objects this backfill added stay with their spaces: they may already be placed, so delete them only from a verified backup.
-- Model review fixes (cpl-v1-asset-review P1-3, P1-5).

-- The six long objects whose footprints still met after the spacing check: radius is the refined model's widest horizontal reach, rounded up.
-- Objects already on a planet keep the radius they were placed with until they next move.
update public.planet_catalog as c set radius = m.radius from (values
  ('bench',0.62),('bridge',1.13),('fence',0.79),('house_small',0.98),('picnic_mat',0.84),('tent',0.99)
) as m(asset_id, radius) where c.asset_id = m.asset_id;

-- Spaces initialized with the earlier starter set lack rock_round and heart_sign, which have no price and so cannot be bought.
-- Adds each one only where the space has none, so a rerun adds nothing.
create function public.planet_starter_backfill() returns integer
language sql security definer set search_path = '' as $$
  with added as (
    insert into public.planet_item(space_id, asset_id)
      select i.space_id, s.asset_id from public.planet_initialized i cross join (values ('rock_round'), ('heart_sign')) as s(asset_id)
      where not exists (select 1 from public.planet_item p where p.space_id = i.space_id and p.asset_id = s.asset_id)
    returning 1)
  select count(*)::integer from added;
$$;
revoke execute on function public.planet_starter_backfill() from public, anon, authenticated;
select public.planet_starter_backfill();
