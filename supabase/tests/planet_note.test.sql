begin;
select plan(14);
insert into auth.users (id,aud,role,email) values
 ('00000000-0000-0000-0000-000000000091','authenticated','authenticated','note-a@example.invalid'),
 ('00000000-0000-0000-0000-000000000092','authenticated','authenticated','note-b@example.invalid'),
 ('00000000-0000-0000-0000-000000000093','authenticated','authenticated','note-c@example.invalid');
create temp table note_ctx (k text primary key, v text);
insert into note_ctx select 'space', public.create_space('00000000-0000-0000-0000-000000000091','2026-12-01','Asia/Seoul')->>'spaceId';
insert into public.space_member(space_id,user_id) select v::uuid,'00000000-0000-0000-0000-000000000092' from note_ctx where k='space';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select throws_ok($$select public.planet_note_leave((select v::uuid from note_ctx where k='space'),null,null)$$,'P0001','INVALID_NOTE','a note needs a phrase or an emoji');
select throws_ok($$select public.planet_note_leave((select v::uuid from note_ctx where k='space'),12::smallint,null)$$,'P0001','INVALID_NOTE','only the twelve fixed phrases can be sent');
select public.planet_note_leave((select v::uuid from note_ctx where k='space'),4::smallint,0::smallint);
select public.planet_note_leave((select v::uuid from note_ctx where k='space'),null,7::smallint);
select is((select count(*) from public.planet_note where space_id=(select v::uuid from note_ctx where k='space')),1::bigint,'each person keeps one note');
select is((select array[coalesce(phrase,-1)::smallint,emoji] from public.planet_note where author='00000000-0000-0000-0000-000000000091'),array[-1,7]::smallint[],'a new note replaces the old one');
-- The author's own opening does not mark their note as seen.
select public.planet_note_seen((select v::uuid from note_ctx where k='space'));
select is((select seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'the author does not deliver their own note');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
select throws_ok($$select public.planet_note_reply((select v::uuid from note_ctx where k='space'),'2000-01-01',0::smallint)$$,'P0001','NOT_FOUND','an answer must name the current note');
select public.planet_note_seen((select v::uuid from note_ctx where k='space'));
select isnt((select seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'opening the planet delivers the partner note');
select lives_ok($$select public.planet_note_reply((select v::uuid from note_ctx where k='space'),(select created_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),0::smallint)$$,'the partner answers with one emoji');
select throws_ok($$select public.planet_note_reply((select v::uuid from note_ctx where k='space'),(select created_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),3::smallint)$$,'P0001','NOT_FOUND','a note takes one answer');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select public.planet_note_seen((select v::uuid from note_ctx where k='space'));
select isnt((select reply_seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'the author receives the answer on the next opening');
select public.planet_note_leave((select v::uuid from note_ctx where k='space'),0::smallint,null);
select is((select array[seen_at::text,reply::text,reply_seen_at::text] from public.planet_note where author='00000000-0000-0000-0000-000000000091'),array[null,null,null]::text[],'a replacing note starts undelivered and unanswered');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000093',true);
select throws_ok($$select public.planet_note_leave((select v::uuid from note_ctx where k='space'),0::smallint,null)$$,'P0001','FORBIDDEN','an outsider cannot leave a note');
set local role authenticated;
select is((select count(*) from public.planet_note),0::bigint,'an outsider cannot read the couple notes');
reset role;
select ok(not has_table_privilege('authenticated','public.planet_note','insert') or not exists (select 1 from pg_policies where tablename='planet_note' and cmd in ('INSERT','UPDATE','ALL')),'clients write notes only through the functions');
select * from finish();
rollback;
