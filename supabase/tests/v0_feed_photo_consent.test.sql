begin;
select plan(8);
insert into auth.users(id,aud,role,email) values
 ('00000000-0000-0000-0000-0000000000c1','authenticated','authenticated','consent-a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000c2','authenticated','authenticated','consent-b@example.invalid');
create temp table ctx(k text primary key,v uuid);
insert into ctx select 'space',(public.create_space('00000000-0000-0000-0000-0000000000c1','2025-01-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.space_member(space_id,user_id,space_active) select v,'00000000-0000-0000-0000-0000000000c2',true from ctx where k='space';

select is(public.has_feed_photo_consent('00000000-0000-0000-0000-0000000000c1'),false,'V0-F20-AC-13 a new user has no photo consent');
select throws_ok($$select public.create_feed_post_dated('00000000-0000-0000-0000-0000000000c1',(select v from ctx where k='space'),'hi','2026-12-01')$$,'P0001','CONSENT_REQUIRED','V0-F20-AC-13 a dated upload without consent is refused');
select throws_ok($$select public.create_feed_post('00000000-0000-0000-0000-0000000000c1',(select v from ctx where k='space'),'hi')$$,'P0001','CONSENT_REQUIRED','V0-F20-AC-13 the older undated upload without consent is refused too');
select is(public.list_feed_posts('00000000-0000-0000-0000-0000000000c1',(select v from ctx where k='space'),null,null,11),'[]'::jsonb,'V0-F20-AC-13 the feed still opens without consent, and the refused upload left no post');
select throws_ok($$select public.grant_feed_photo_consent('00000000-0000-0000-0000-0000000000c1','other-notice')$$,'P0001','INVALID_REQUEST','V0-F20-AC-13 an unknown notice version is rejected');
select public.grant_feed_photo_consent('00000000-0000-0000-0000-0000000000c1','feed-photo-v1');
select public.grant_feed_photo_consent('00000000-0000-0000-0000-0000000000c1','feed-photo-v1');
select is((select count(*) from public.feed_photo_consent_event where user_id='00000000-0000-0000-0000-0000000000c1'),1::bigint,'V0-F20-AC-13 agreeing twice records the consent once');
select isnt(public.create_feed_post_dated('00000000-0000-0000-0000-0000000000c1',(select v from ctx where k='space'),'hi','2026-12-01')->>'id',null,'V0-F20-AC-13 an upload after consent is accepted');
select throws_ok($$select public.create_feed_post_dated('00000000-0000-0000-0000-0000000000c2',(select v from ctx where k='space'),'hi','2026-12-01')$$,'P0001','CONSENT_REQUIRED','V0-F20-AC-13 consent is per user: the partner is still refused');
select * from finish();
rollback;
