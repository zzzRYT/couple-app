begin;
select plan(7);
insert into auth.users(id,aud,role,email) values
 ('00000000-0000-0000-0000-0000000000e1','authenticated','authenticated','date-a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000e2','authenticated','authenticated','date-b@example.invalid');
select public.grant_feed_photo_consent('00000000-0000-0000-0000-0000000000e1','feed-photo-v1');
create temp table ctx(k text primary key,v uuid);
insert into ctx select 'space',(public.create_space('00000000-0000-0000-0000-0000000000e1','2025-01-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.space_member(space_id,user_id,space_active) select v,'00000000-0000-0000-0000-0000000000e2',true from ctx where k='space';
insert into ctx select 'post',(public.create_feed_post_dated('00000000-0000-0000-0000-0000000000e1',(select v from ctx where k='space'),'photo','2020-02-29')->>'id')::uuid;
select is((select post_date from public.feed_post where id=(select v from ctx where k='post')), '2020-02-29'::date, 'a picked date is stored separately');
select public.finish_feed_post('00000000-0000-0000-0000-0000000000e1',(select v from ctx where k='space'),(select v from ctx where k='post'),1,1,1);
select is(public.list_feed_posts_dated('00000000-0000-0000-0000-0000000000e2',(select v from ctx where k='space'),null,null,'2020-02-01',51)->0->>'postDate','2020-02-29','month query uses the post date');
select is(jsonb_array_length(public.list_feed_posts_dated('00000000-0000-0000-0000-0000000000e2',(select v from ctx where k='space'),null,null,'2020-03-01',51)),0,'other months do not include it');
select throws_ok($$select public.update_feed_post_date('00000000-0000-0000-0000-0000000000e2',(select v from ctx where k='space'),(select v from ctx where k='post'),'2021-01-01')$$,'P0001','NOT_FOUND','partner cannot edit the date');
select is(public.update_feed_post_date('00000000-0000-0000-0000-0000000000e1',(select v from ctx where k='space'),(select v from ctx where k='post'),'2021-01-01')->>'postDate','2021-01-01','author can edit the date');
select throws_ok($$select public.update_feed_post_date('00000000-0000-0000-0000-0000000000e1',(select v from ctx where k='space'),(select v from ctx where k='post'),null)$$,'P0001','INVALID_REQUEST','null dates are rejected');
select is(jsonb_array_length(public.list_feed_posts_dated('00000000-0000-0000-0000-0000000000e1',(select v from ctx where k='space'),'2021-01-01',(select v from ctx where k='post'),null,51)),0,'cursor excludes the last returned post');
select * from finish();
rollback;
