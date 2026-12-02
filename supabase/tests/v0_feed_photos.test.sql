begin;
select plan(17);
insert into auth.users(id,aud,role,email) values
 ('00000000-0000-0000-0000-0000000000d1','authenticated','authenticated','photos-a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000d2','authenticated','authenticated','photos-b@example.invalid'),
 ('00000000-0000-0000-0000-0000000000d3','authenticated','authenticated','photos-c@example.invalid');
select public.grant_feed_photo_consent(id,'feed-photo-v1') from auth.users where id in ('00000000-0000-0000-0000-0000000000d1','00000000-0000-0000-0000-0000000000d2','00000000-0000-0000-0000-0000000000d3');
create temp table ctx(k text primary key,v uuid);
insert into ctx select 'space',(public.create_space('00000000-0000-0000-0000-0000000000d1','2025-01-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.space_member(space_id,user_id,space_active) select v,'00000000-0000-0000-0000-0000000000d2',true from ctx where k='space';
create temp table started as select public.create_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),' 바다 #여행 ','2026-11-30',3,array['여행','trip'],' 제주 ','sunny','love') as result;
insert into ctx select 'post',(result->>'id')::uuid from started;

select is((select result->'paths' from started),jsonb_build_array((select v from ctx where k='space')::text||'/feed/'||(select v from ctx where k='post')::text||'.jpg',(select v from ctx where k='space')::text||'/feed/'||(select v from ctx where k='post')::text||'-1.jpg',(select v from ctx where k='space')::text||'/feed/'||(select v from ctx where k='post')::text||'-2.jpg'),
  'V0-F20-AC-14 a post of three photos gets three object paths under the space folder, the first photo''s first');
select is((select row(tags,place,weather,mood,post_date)::text from public.feed_post where id=(select v from ctx where k='post')),row(array['여행','trip'],'제주','sunny','love','2026-11-30'::date)::text,'V0-F20-AC-15 tags, the trimmed place, weather, mood and the date are stored on the post');
select is(jsonb_array_length(public.list_feed_posts_dated('00000000-0000-0000-0000-0000000000d2',(select v from ctx where k='space'),null,null,null,51)),0,'V0-F20-AC-14 the post stays hidden until its photos are stored');
select throws_ok($$select public.pending_feed_post_photos('00000000-0000-0000-0000-0000000000d2',(select v from ctx where k='space'),(select v from ctx where k='post'))$$,'P0001','NOT_FOUND','V0-F20-AC-14 only the writer finishes their post');
select throws_ok($$select public.pending_feed_post_photos('00000000-0000-0000-0000-0000000000d3',(select v from ctx where k='space'),(select v from ctx where k='post'))$$,'P0001','NOT_FOUND','V0-F20-AC-03 a non-member cannot reach a pending post');
select is(public.pending_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='post')),array(select jsonb_array_elements_text(result->'paths') from started),'V0-F20-AC-14 the writer reads the paths of their pending post in order');
select throws_ok($$select public.finish_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='post'),'[{"bytes":1,"width":1,"height":1}]')$$,'P0001','INVALID_REQUEST','V0-F20-AC-14 a post finishes only with a size for every photo');
select is((select jsonb_agg(jsonb_build_object('w',x->'width','h',x->'height')) from jsonb_array_elements(public.finish_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='post'),
  '[{"bytes":10,"width":1080,"height":1350},{"bytes":11,"width":1080,"height":1080},{"bytes":12,"width":800,"height":1000}]')->'photos') x),'[{"w":1080,"h":1080},{"w":800,"h":1000}]'::jsonb,'V0-F20-AC-14 the finished post lists its other photos in order after the first');
select is((select jsonb_build_object('w',x->'width','tags',x->'tags','place',x->'place','weather',x->'weather','mood',x->'mood','n',jsonb_array_length(x->'photos')) from jsonb_array_elements(public.list_feed_posts('00000000-0000-0000-0000-0000000000d2',(select v from ctx where k='space'),null,null,11)) x),
  '{"w":1080,"tags":["여행","trip"],"place":"제주","weather":"sunny","mood":"love","n":2}'::jsonb,'V0-F20-AC-15 the partner sees the photos and the new fields');
select throws_ok($$select public.pending_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='post'))$$,'P0001','NOT_FOUND','V0-F20-AC-14 a finished post cannot be finished again');

select throws_ok($$select public.create_feed_post_photos('00000000-0000-0000-0000-0000000000d3',(select v from ctx where k='space'),'','2026-11-30',1,'{}',null,null,null)$$,'P0001','NOT_FOUND','V0-F20-AC-03 a non-member cannot post photos');
select ok(not has_table_privilege('authenticated','public.feed_post_photo','select') and not has_table_privilege('anon','public.feed_post_photo','select'),'V0-F20-AC-03 the app roles have no direct access to the photo rows');
select throws_ok($$select public.create_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),'','2026-11-30',11,'{}',null,null,null)$$,'P0001','INVALID_REQUEST','V0-F20-AC-14 a post holds at most ten photos');
select throws_ok($$select public.create_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),'','2026-11-30',1,array['Upper'],null,null,null)$$,'P0001','INVALID_REQUEST','V0-F20-AC-15 tags are stored lowercase only');
select throws_ok($$select public.create_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),'','2026-11-30',1,array['a','a'],null,null,null)$$,'P0001','INVALID_REQUEST','V0-F20-AC-15 a tag is stored once');
select throws_ok($$select public.create_feed_post_photos('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),'','2026-11-30',1,'{}',null,'foggy',null)$$,'23514',null,'V0-F20-AC-15 weather comes from the fixed set');

select public.delete_feed_post('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='post'));
select is((select array_agg(object_path order by object_path) from public.due_feed_photo_removals(public.app_now()) where post_id=(select v from ctx where k='post')),array(select jsonb_array_elements_text(result->'paths') from started order by 1),'V0-F20-AC-08 V0-F20-AC-14 a deleted post waits with every one of its objects');
select * from finish();
rollback;
