begin;
select plan(18);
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
-- Delivery marks only the version shown, by kind, author and time.
select throws_ok($$select public.planet_note_seen((select v::uuid from note_ctx where k='space'),'note','00000000-0000-0000-0000-000000000091',(select created_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'))$$,'P0001','INVALID_NOTE','the author cannot deliver their own note');
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
select throws_ok($$select public.planet_note_reply((select v::uuid from note_ctx where k='space'),'2000-01-01',0::smallint)$$,'P0001','NOT_FOUND','an answer must name the current note');
select public.planet_note_seen((select v::uuid from note_ctx where k='space'),'note','00000000-0000-0000-0000-000000000091','2000-01-01');
select is((select seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'a version that was not shown is not marked seen');
select public.planet_note_seen((select v::uuid from note_ctx where k='space'),'note','00000000-0000-0000-0000-000000000091',(select created_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'));
select isnt((select seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'opening the planet delivers the partner note');
select lives_ok($$select public.planet_note_reply((select v::uuid from note_ctx where k='space'),(select created_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),0::smallint)$$,'the partner answers with one emoji');
select throws_ok($$select public.planet_note_reply((select v::uuid from note_ctx where k='space'),(select created_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),3::smallint)$$,'P0001','NOT_FOUND','a note takes one answer');
-- Regression: the partner's new note and the answer to one's own note wait together; delivering one leaves the other unseen.
select public.planet_note_leave((select v::uuid from note_ctx where k='space'),1::smallint,null);
update public.planet_note set created_at='2026-12-14 01:00+00' where author='00000000-0000-0000-0000-000000000092';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select public.planet_note_seen((select v::uuid from note_ctx where k='space'),'note','00000000-0000-0000-0000-000000000092','2026-12-14 01:00+00');
select isnt((select seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000092'),null::timestamptz,'the shown partner note is delivered');
select is((select reply_seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'the answer that was not shown yet stays unseen');
select public.planet_note_seen((select v::uuid from note_ctx where k='space'),'reply','00000000-0000-0000-0000-000000000091',(select replied_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'));
select isnt((select reply_seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000091'),null::timestamptz,'the answer is delivered when it is shown next');
-- A note replaced after it was shown is not marked by the old version.
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000092',true);
select public.planet_note_leave((select v::uuid from note_ctx where k='space'),2::smallint,null);
update public.planet_note set created_at='2026-12-14 02:00+00' where author='00000000-0000-0000-0000-000000000092';
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000091',true);
select public.planet_note_seen((select v::uuid from note_ctx where k='space'),'note','00000000-0000-0000-0000-000000000092','2026-12-14 01:00+00');
select is((select seen_at from public.planet_note where author='00000000-0000-0000-0000-000000000092'),null::timestamptz,'a note replaced after it was shown stays unseen');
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
