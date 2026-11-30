begin;
select plan(13);
insert into auth.users(id,aud,role,email) values
 ('00000000-0000-0000-0000-0000000000d1','authenticated','authenticated','reaction-a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000d2','authenticated','authenticated','reaction-b@example.invalid'),
 ('00000000-0000-0000-0000-0000000000d3','authenticated','authenticated','reaction-c@example.invalid');
create temp table ctx(k text primary key,v uuid);
insert into ctx select 'space',(public.create_space('00000000-0000-0000-0000-0000000000d1','2025-01-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.space_member(space_id,user_id,space_active) select v,'00000000-0000-0000-0000-0000000000d2',true from ctx where k='space';
insert into ctx select 'event',(public.create_space_event('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),'Dinner','2025-05-03',null,null,'none',null)->>'id')::uuid;
select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='event'),'❤️');
select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='event'),'😀');
select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d2',(select v from ctx where k='space'),(select v from ctx where k='event'),'❤️');
select is(jsonb_array_length(public.space_snapshot('00000000-0000-0000-0000-0000000000d2',(select v from ctx where k='space'))->'eventReactions'),3,'members see multiple reactions');
select throws_ok($$select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d3',(select v from ctx where k='space'),(select v from ctx where k='event'),'😀')$$,'P0001','NOT_FOUND','non-member cannot react');
select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='event'),'❤️');
select is((select count(*) from public.space_event_reaction where event_id=(select v from ctx where k='event')),2::bigint,'toggling removes only the actor reaction');
select ok(not has_table_privilege('authenticated','public.space_event_reaction','insert'),'direct insert denied');
select ok(not has_table_privilege('authenticated','public.space_event_reaction','update'),'direct update denied');
select ok(not has_table_privilege('authenticated','public.space_event_reaction','delete'),'direct delete denied');
select ok(not has_function_privilege('authenticated','public.toggle_space_event_reaction(uuid,uuid,uuid,text)','execute'),'direct toggle denied');
select throws_ok($$select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),gen_random_uuid(),'😀')$$,'P0001','NOT_FOUND','unknown event rejected');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select is((select count(*) from public.space_event_reaction),2::bigint,'member can read reactions');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d3',true);
select is((select count(*) from public.space_event_reaction),0::bigint,'non-member cannot read reactions');
reset role;
select public.delete_space_event('00000000-0000-0000-0000-0000000000d2',(select v from ctx where k='space'),(select v from ctx where k='event'),1);
select throws_ok($$select public.toggle_space_event_reaction('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'),(select v from ctx where k='event'),'😀')$$,'P0001','NOT_FOUND:{"gone":true}','deleted event rejected');
select is(public.space_snapshot('00000000-0000-0000-0000-0000000000d1',(select v from ctx where k='space'))->'eventReactions','[]'::jsonb,'deleted event reactions hidden');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-0000000000d1',true);
select is((select count(*) from public.space_event_reaction),0::bigint,'deleted event reactions are not readable');
reset role;
select * from finish();
rollback;
