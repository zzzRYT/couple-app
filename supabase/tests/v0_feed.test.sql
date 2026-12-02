begin;
select plan(27);
insert into auth.users(id,aud,role,email) values
 ('00000000-0000-0000-0000-0000000000f1','authenticated','authenticated','feed-a@example.invalid'),
 ('00000000-0000-0000-0000-0000000000f2','authenticated','authenticated','feed-b@example.invalid'),
 ('00000000-0000-0000-0000-0000000000f3','authenticated','authenticated','feed-c@example.invalid');
select public.grant_feed_photo_consent('00000000-0000-0000-0000-0000000000f1','feed-photo-v1');
select public.grant_feed_photo_consent('00000000-0000-0000-0000-0000000000f2','feed-photo-v1');
create temp table ctx(k text primary key,v uuid);
insert into ctx select 'space',(public.create_space('00000000-0000-0000-0000-0000000000f1','2025-01-01','Asia/Seoul')->>'spaceId')::uuid;
insert into public.space_member(space_id,user_id,space_active) select v,'00000000-0000-0000-0000-0000000000f2',true from ctx where k='space';

select is(public.list_feed_posts('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),null,null,11),'[]'::jsonb,'V0-F20-AC-10 a new space has an empty feed');
insert into ctx select 'post',(public.create_feed_post('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),'  첫 사진  ')->>'id')::uuid;
select is((select photo_path from public.feed_post where id=(select v from ctx where k='post')),(select v from ctx where k='space')::text||'/feed/'||(select v from ctx where k='post')::text||'.jpg','V0-F20-AC-02 the row maps to an object path under the space folder');
select is(public.list_feed_posts('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),null,null,11),'[]'::jsonb,'V0-F20-AC-02 a post whose photo is not stored yet is hidden');
select throws_ok($$select public.finish_feed_post('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'),1000,1080,1350)$$,'P0001','NOT_FOUND','V0-F20-AC-02 only the writer finishes their upload');
select is(public.finish_feed_post('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),(select v from ctx where k='post'),1000,1080,1350)-'id'-'createdAt'-'postDate'-'path',
  jsonb_build_object('authorId','00000000-0000-0000-0000-0000000000f1','caption','첫 사진','width',1080,'height',1350,'photos','[]'::jsonb,'tags','[]'::jsonb,'place',null,'weather',null,'mood',null,'likeCount',0,'likedByMe',false,'commentCount',0),'V0-F20-AC-02 a finished post carries its trimmed caption and photo size');
select is(jsonb_array_length(public.list_feed_posts('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),null,null,11)),1,'V0-F20-AC-02 the partner sees the post');
select throws_ok($$select public.list_feed_posts('00000000-0000-0000-0000-0000000000f3',(select v from ctx where k='space'),null,null,11)$$,'P0001','NOT_FOUND','V0-F20-AC-03 a non-member cannot read the feed');
select throws_ok($$select public.create_feed_post('00000000-0000-0000-0000-0000000000f3',(select v from ctx where k='space'),'hi')$$,'P0001','NOT_FOUND','V0-F20-AC-03 a non-member cannot post');
select throws_ok($$select public.create_feed_post('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),repeat('a',301))$$,'P0001','INVALID_REQUEST','V0-F20-AC-02 a caption over 300 characters is rejected');

insert into public.feed_post(space_id,created_by,caption,photo_path,photo_bytes,photo_width,photo_height,created_at,ready_at)
  select (select v from ctx where k='space'),'00000000-0000-0000-0000-0000000000f2','n'||g,'p/'||g,1,1,1,'2025-01-01T00:00:00Z'::timestamptz+g*interval '1 minute',public.app_now() from generate_series(1,12) g;
select is((select jsonb_agg(x->>'caption') from jsonb_array_elements(public.list_feed_posts('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),null,null,3)) x),'["첫 사진","n12","n11"]'::jsonb,'V0-F20-AC-04 the feed lists newest first up to the limit');
select is((select jsonb_agg(x->>'caption') from jsonb_array_elements(public.list_feed_posts('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),'2025-01-01T00:11:00Z',(select id from public.feed_post where caption='n11'),3)) x),'["n10","n9","n8"]'::jsonb,'V0-F20-AC-04 the cursor continues after the last shown post');
select is(public.list_feed_posts('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),'2025-01-01T00:01:00Z',(select id from public.feed_post where caption='n1'),3),'[]'::jsonb,'V0-F20-AC-04 nothing follows the oldest post');

select is(public.set_feed_like('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'),true),'{"likeCount":1,"likedByMe":true}'::jsonb,'V0-F20-AC-06 the partner likes the post');
select is(public.set_feed_like('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'),true),'{"likeCount":1,"likedByMe":true}'::jsonb,'V0-F20-AC-06 liking twice keeps one like');
select is(public.set_feed_like('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'),false),'{"likeCount":0,"likedByMe":false}'::jsonb,'V0-F20-AC-06 unliking removes the like');
select throws_ok($$select public.set_feed_like('00000000-0000-0000-0000-0000000000f3',(select v from ctx where k='space'),(select v from ctx where k='post'),true)$$,'P0001','NOT_FOUND','V0-F20-AC-03 a non-member cannot like');

insert into ctx select 'comment',(public.create_feed_comment('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'),'  예쁘다  ')->>'id')::uuid;
select is((select jsonb_agg(x->>'body') from jsonb_array_elements(public.list_feed_comments('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),(select v from ctx where k='post'))) x),'["예쁘다"]'::jsonb,'V0-F20-AC-07 the writer reads the partner''s trimmed comment');
select throws_ok($$select public.create_feed_comment('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),(select v from ctx where k='post'),'   ')$$,'P0001','INVALID_REQUEST','V0-F20-AC-07 a blank comment is rejected');
select throws_ok($$select public.delete_feed_comment('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),(select v from ctx where k='post'),(select v from ctx where k='comment'))$$,'P0001','NOT_FOUND','V0-F20-AC-07 only the writer deletes a comment');
select lives_ok($$select public.delete_feed_comment('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'),(select v from ctx where k='comment'))$$,'V0-F20-AC-07 the writer deletes their comment');

select throws_ok($$select public.delete_feed_post('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),(select v from ctx where k='post'))$$,'P0001','NOT_FOUND','V0-F20-AC-08 the partner cannot delete the writer''s post');
select is(public.delete_feed_post('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),(select v from ctx where k='post')),(select photo_path from public.feed_post where id=(select v from ctx where k='post')),'V0-F20-AC-08 deleting returns the object path to remove');
select is((select count(*)::int from jsonb_array_elements(public.list_feed_posts('00000000-0000-0000-0000-0000000000f2',(select v from ctx where k='space'),null,null,51)) x where x->>'caption'='첫 사진'),0,'V0-F20-AC-08 a deleted post leaves the feed at once');
select is((select count(*)::int from public.due_feed_photo_removals(public.app_now()) where post_id=(select v from ctx where k='post')),1,'V0-F20-AC-08 the deleted post waits until its object is removed');
select public.finish_feed_photo_removal((select v from ctx where k='post'));
select is((select count(*)::int from public.feed_post where id=(select v from ctx where k='post')),0,'V0-F20-AC-08 the row goes after its object');
insert into ctx select 'stale',(public.create_feed_post('00000000-0000-0000-0000-0000000000f1',(select v from ctx where k='space'),'')->>'id')::uuid;
select is((select array_agg(post_id) from public.due_feed_photo_removals(public.app_now()+interval '2 hours')),array[(select v from ctx where k='stale')],'V0-F20-AC-08 an upload that never finished is swept after an hour');
select ok(not has_table_privilege('authenticated','public.feed_post','select') and not has_table_privilege('authenticated','public.feed_like','insert') and not has_table_privilege('authenticated','public.feed_comment','insert'),'V0-F20-AC-03 the app roles have no direct access to feed tables');
select * from finish();
rollback;
