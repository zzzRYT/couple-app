begin;
select plan(53);
insert into auth.users (id,aud,role,email) values
 ('00000000-0000-0000-0000-000000000091','authenticated','authenticated','farm-a@example.invalid'),
 ('00000000-0000-0000-0000-000000000092','authenticated','authenticated','farm-b@example.invalid');
create temp table farm_ctx (k text primary key, v uuid);
insert into farm_ctx select 'space', (public.create_space('00000000-0000-0000-0000-000000000091','2026-12-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.space_member(space_id,user_id) select v,'00000000-0000-0000-0000-000000000092' from farm_ctx where k='space';
create function pg_temp.space() returns uuid language sql as $$ select v from farm_ctx where k='space' $$;
create function pg_temp.ctx(key text) returns uuid language sql as $$ select v from farm_ctx where k=key $$;
create function pg_temp.potatoes() returns integer language sql as $$ select potatoes from public.planet_wallet where space_id=pg_temp.space() $$;
create function pg_temp.ripen(plot uuid) returns void language sql as $$ update public.planet_farm_plot set ready_at=now()-interval '1 second', planted_at=now()-interval '2 hours' where id=plot $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);

-- Start: the captain's eight objects, an empty wallet, two tilled plots and four quick first plantings.
select public.planet_initialize(pg_temp.space());
select public.planet_initialize(pg_temp.space());
select set_eq($$select asset_id from public.planet_item where space_id=pg_temp.space()$$, array['tree_round','bush_round','flower_tulip','rock_round','bench','chair','tent','heart_sign'], 'a new planet starts with the eight starter objects');
select is((select row(potatoes,star_pieces,onboarding_left)::text from public.planet_wallet where space_id=pg_temp.space()), '(0,0,4)', 'a new wallet has no potatoes and four quick plantings');
select is((select count(*) from public.planet_farm_plot where space_id=pg_temp.space()), 2::bigint, 'two tilled plots wait on a new planet, once');
insert into farm_ctx select 'p'||row_number() over (order by id), id from public.planet_farm_plot where space_id=pg_temp.space();

-- Tilling shares the surface with objects and stops at the level's plot count.
insert into farm_ctx select 'p3', public.planet_farm_till(pg_temp.space(), array[0.0,-1.0,0.0]::float8[], 0);
select throws_ok($$select public.planet_farm_till(pg_temp.space(), array[0.0,-1.0,0.0]::float8[], 0)$$, 'P0001', 'OVERLAP', 'a plot cannot overlap another plot');
select ok((select position from public.planet_surface_plot where id=pg_temp.ctx('p3')) = array[0.0,-1.0,0.0]::float8[] and (select radius from public.planet_surface_plot where id=pg_temp.ctx('p3')) = 0.62, 'a tilled plot claims a 0.62 surface footprint');
select throws_ok($$select public.planet_farm_till(pg_temp.space(), array[0.0,2.0,0.0]::float8[], 0)$$, 'P0001', 'INVALID_PLACEMENT', 'a plot needs a unit surface position');
insert into farm_ctx select 'p4', public.planet_farm_till(pg_temp.space(), array[1.0,0.0,0.0]::float8[], 90);
select throws_ok($$select public.planet_farm_till(pg_temp.space(), array[-1.0,0.0,0.0]::float8[], 0)$$, 'P0001', 'PLOT_CAPACITY', 'level 1 has four plots');
update public.planet_progress set max_level=2 where space_id=pg_temp.space();
select lives_ok($$select public.planet_farm_till(pg_temp.space(), array[-1.0,0.0,0.0]::float8[], 0)$$, 'level 2 opens six plots, apart from the object limit');
update public.planet_progress set max_level=1 where space_id=pg_temp.space();
select ok(not public.planet_surface_available(pg_temp.space(), array[1.0,0.0,0.0]::float8[], 0.4, null, null), 'objects cannot be placed on a plot');

-- Growth: the first four plantings ripen in a minute and give exactly three; later ones take two hours.
select is(public.planet_farm_plant(pg_temp.space(), pg_temp.ctx('p1')), now() + interval '1 minute', 'the first planting ripens in one minute');
select throws_ok($$select public.planet_farm_plant(pg_temp.space(), pg_temp.ctx('p1'))$$, 'P0001', 'PLOT_BUSY', 'a planted plot cannot be planted again');
select throws_ok($$select public.planet_farm_harvest(pg_temp.space(), pg_temp.ctx('p1'))$$, 'P0001', 'NOT_READY', 'an unripe plot cannot be harvested');
select pg_temp.ripen(pg_temp.ctx('p1'));
select is(public.planet_farm_harvest(pg_temp.space(), pg_temp.ctx('p1')), '{"bumper": false, "potatoes": 3}'::jsonb, 'an onboarding plot always yields three');
select is((select planted_at from public.planet_farm_plot where id=pg_temp.ctx('p1')), null, 'a harvested plot is tilled and empty again');
select throws_ok($$select public.planet_farm_harvest(pg_temp.space(), pg_temp.ctx('p1'))$$, 'P0001', 'NOT_READY', 'a plot is harvested once');
select public.planet_farm_plant(pg_temp.space(), pg_temp.ctx('p1'));
select public.planet_farm_plant(pg_temp.space(), pg_temp.ctx('p2'));
select public.planet_farm_plant(pg_temp.space(), pg_temp.ctx('p3'));
select is(public.planet_farm_plant(pg_temp.space(), pg_temp.ctx('p4')), now() + interval '2 hours', 'after four quick plantings a potato takes two hours');
select is((select onboarding_left from public.planet_wallet where space_id=pg_temp.space()), 0, 'the quick plantings are used up');

-- Water: every growing plot loses a quarter of its growth once; the cooldown is shared by the planet.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
select is(public.planet_farm_water(pg_temp.space()), 4, 'one watering covers every growing plot');
select is((select ready_at from public.planet_farm_plot where id=pg_temp.ctx('p4')), now() + interval '90 minutes', 'water cuts a two-hour potato to ninety minutes');
select is((select watered_by from public.planet_farm_plot where id=pg_temp.ctx('p4')), '00000000-0000-0000-0000-000000000092'::uuid, 'the plot records who watered it');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select throws_ok($$select public.planet_farm_water(pg_temp.space())$$, 'P0001', 'WATER_COOLDOWN', 'the partner shares the two-hour cooldown');
update public.planet_wallet set water_ready_at=now()-interval '1 second' where space_id=pg_temp.space();
select throws_ok($$select public.planet_farm_water(pg_temp.space())$$, 'P0001', 'NOTHING_TO_WATER', 'a plot is watered once per planting');
select is((select water_ready_at from public.planet_wallet where space_id=pg_temp.space()), now()-interval '1 second', 'a refused watering does not start the cooldown');

-- Harvest math: two to four, a bumper adds two, onboarding is fixed.
select is(public.planet_harvest_yield(0, 0.5, false), 2, 'lowest roll yields two');
select is(public.planet_harvest_yield(0.5, 0.5, false), 3, 'middle roll yields three');
select is(public.planet_harvest_yield(0.999, 0.5, false), 4, 'highest roll yields four');
select is(public.planet_harvest_yield(1, 0.5, false), 4, 'a roll of one stays at four');
select is(public.planet_harvest_yield(0.999, 0.05, false), 6, 'a bumper harvest adds two');
select is(public.planet_harvest_yield(0.999, 0.05, true), 3, 'onboarding ignores the rolls');
select pg_temp.ripen(pg_temp.ctx('p4'));
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
-- BETWEEN repeats its operand, so the harvest runs once in a subquery.
select ok(gained between 2 and 6, 'a regular harvest yields two to six') from (select (public.planet_farm_harvest(pg_temp.space(), pg_temp.ctx('p4'))->>'potatoes')::integer as gained offset 0) as harvest;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);

-- Shop: prices come from planet_price, the debit and the grant share one transaction, and retries do not charge twice.
update public.planet_wallet set potatoes=3 where space_id=pg_temp.space();
select throws_ok($$select public.planet_shop_buy(pg_temp.space(), 'tree_pine', '00000000-0000-0000-0000-0000000000f1')$$, 'P0001', 'INSUFFICIENT', 'a purchase needs enough potatoes');
update public.planet_wallet set potatoes=30 where space_id=pg_temp.space();
insert into farm_ctx select 'pine', public.planet_shop_buy(pg_temp.space(), 'tree_pine', '00000000-0000-0000-0000-0000000000f1');
select is(pg_temp.potatoes(), 18, 'a 12-potato object costs twelve');
select is(public.planet_shop_buy(pg_temp.space(), 'tree_pine', '00000000-0000-0000-0000-0000000000f1'), pg_temp.ctx('pine'), 'a retried purchase returns the same item');
select is(pg_temp.potatoes(), 18, 'a retried purchase does not charge again');
select is((select position from public.planet_item where id=pg_temp.ctx('pine')), null, 'a bought object goes to the shared bag');
select throws_ok($$select public.planet_shop_buy(pg_temp.space(), 'stump', '00000000-0000-0000-0000-0000000000f1')$$, 'P0001', 'IDEMPOTENCY_CONFLICT', 'a request id cannot buy something else');
select throws_ok($$select public.planet_shop_buy(pg_temp.space(), 'tree_pine', '00000000-0000-0000-0000-0000000000f2')$$, 'P0001', 'ALREADY_OWNED', 'an owned object is not sold again');
select throws_ok($$select public.planet_shop_buy(pg_temp.space(), 'bench', '00000000-0000-0000-0000-0000000000f3')$$, 'P0001', 'NOT_FOR_SALE', 'starter objects are not sold');

-- Star pieces become potatoes one way; outfits cost potatoes and each partner wears their own.
select throws_ok($$select public.planet_star_exchange(pg_temp.space(), 1, '00000000-0000-0000-0000-0000000000e1')$$, 'P0001', 'INSUFFICIENT', 'an exchange needs a star piece');
update public.planet_wallet set star_pieces=1 where space_id=pg_temp.space();
select public.planet_star_exchange(pg_temp.space(), 1, '00000000-0000-0000-0000-0000000000e1');
select public.planet_star_exchange(pg_temp.space(), 1, '00000000-0000-0000-0000-0000000000e1');
select is((select row(potatoes,star_pieces)::text from public.planet_wallet where space_id=pg_temp.space()), '(48,0)', 'one star piece gives thirty potatoes, once per request');
select public.planet_outfit_buy(pg_temp.space(), 'prince', '00000000-0000-0000-0000-0000000000d1');
select is(pg_temp.potatoes(), 0, 'a special outfit costs forty-eight');
select throws_ok($$select public.planet_outfit_buy(pg_temp.space(), 'pajama', '00000000-0000-0000-0000-0000000000d2')$$, 'P0001', 'INSUFFICIENT', 'an outfit needs enough potatoes');
select throws_ok($$select public.planet_outfit_wear(pg_temp.space(), 'pajama')$$, 'P0001', 'NOT_OWNED', 'an unowned outfit cannot be worn');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
select public.planet_outfit_wear(pg_temp.space(), 'prince');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select public.planet_outfit_wear(pg_temp.space(), 'none');
select set_eq($$select user_id::text||':'||outfit from public.planet_outfit_worn where space_id=pg_temp.space()$$, array['00000000-0000-0000-0000-000000000091:none','00000000-0000-0000-0000-000000000092:prince'], 'both partners share outfits and each wears their own');

-- Clearing: only an empty plot, and its surface frees up.
select throws_ok($$select public.planet_farm_clear(pg_temp.space(), pg_temp.ctx('p1'))$$, 'P0001', 'PLOT_BUSY', 'a growing plot cannot be cleared');
select public.planet_farm_clear(pg_temp.space(), pg_temp.ctx('p4'));
select ok(public.planet_surface_available(pg_temp.space(), array[1.0,0.0,0.0]::float8[], 0.4, null, null), 'clearing a plot frees its surface');

-- The price table holds every non-starter object once, in the captain's tiers.
select set_eq($$select potatoes, count(*) from public.planet_price where kind='object' group by potatoes$$, $$values (12,20::bigint),(24,18::bigint),(36,12::bigint)$$, 'fifty objects cost 12, 24 or 36 potatoes');
select set_eq($$select asset_id from public.planet_catalog where asset_id not in (select item from public.planet_price) and asset_id <> 'sample-tree'$$, array['tree_round','bush_round','flower_tulip','rock_round','bench','chair','tent','heart_sign'], 'only the starter objects have no price');
select ok(not has_function_privilege('authenticated','public.planet_harvest_yield(double precision,double precision,boolean)','execute') and not has_function_privilege('authenticated','public.planet_farm_insert(uuid,double precision[],integer)','execute'), 'clients cannot call the farm internals');
select throws_ok($$select public.planet_test_star(pg_temp.space())$$, 'P0001', 'FORBIDDEN', 'only testers grant star pieces');
-- A space initialized with the earlier starter set gets rock_round and heart_sign once and keeps what it had.
insert into auth.users (id,aud,role,email) values ('00000000-0000-0000-0000-000000000093','authenticated','authenticated','farm-c@example.invalid');
insert into farm_ctx select 'old', (public.create_space('00000000-0000-0000-0000-000000000093','2026-12-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.planet_initialized select v from farm_ctx where k='old';
insert into public.planet_item(space_id, asset_id) select pg_temp.ctx('old'), a from unnest(array['tree_round','bush_round','flower_tulip','bench','chair','lamp_floor','tent','mailbox']) a;
select ok(public.planet_starter_backfill() >= 2, 'the backfill tops up spaces initialized with the earlier starter set');
select is(public.planet_starter_backfill(), 0, 'a rerun of the backfill adds nothing');
select set_eq($$select asset_id from public.planet_item where space_id=pg_temp.ctx('old')$$, array['tree_round','bush_round','flower_tulip','bench','chair','lamp_floor','tent','mailbox','rock_round','heart_sign'], 'the earlier space keeps its objects and gains rock_round and heart_sign once');
select * from finish();
rollback;
