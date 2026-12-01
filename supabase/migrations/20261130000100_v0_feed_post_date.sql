-- rollback: drop the dated feed functions and index, restore feed_post_json from 20261129000100, then drop post_date.
alter table public.feed_post add column post_date date;
update public.feed_post f set post_date=(f.created_at at time zone s.time_zone)::date from public.couple_space s where s.id=f.space_id;
alter table public.feed_post alter column post_date set not null, alter column post_date set default current_date;
create index feed_post_date_page on public.feed_post(space_id,post_date desc,id desc) where ready_at is not null and deleted_at is null;

create or replace function public.feed_post_json(post public.feed_post, actor uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',post.id,'authorId',post.created_by,'caption',post.caption,'path',post.photo_path,'width',post.photo_width,'height',post.photo_height,'createdAt',post.created_at,'postDate',post.post_date,
    'likeCount',(select count(*) from public.feed_like l where l.post_id=post.id),
    'likedByMe',exists(select 1 from public.feed_like l where l.post_id=post.id and l.user_id=actor),
    'commentCount',(select count(*) from public.feed_comment c where c.post_id=post.id))
$$;
-- Preserve the original RPC for older app versions and initialize the date in the space's time zone.
create or replace function public.create_feed_post(actor uuid, target uuid, p_caption text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare new_id uuid := gen_random_uuid(); object_path text;
begin
  perform public.require_member(actor,target);
  perform 1 from public.couple_space where id=target for update;
  if p_caption is null or char_length(btrim(p_caption))>300 then raise exception 'INVALID_REQUEST'; end if;
  if (select count(*) from public.feed_post f where f.space_id=target and f.deleted_at is null)>=1000 then raise exception 'INVALID_REQUEST'; end if;
  object_path := target::text || '/feed/' || new_id::text || '.jpg';
  insert into public.feed_post(id,space_id,created_by,caption,photo_path,post_date)
    values(new_id,target,actor,btrim(p_caption),object_path,(public.app_now() at time zone (select time_zone from public.couple_space where id=target))::date);
  return jsonb_build_object('id',new_id,'path',object_path);
end $$;
create function public.create_feed_post_dated(actor uuid, target uuid, p_caption text, p_date date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb;
begin
  if p_date is null then raise exception 'INVALID_REQUEST'; end if;
  result := public.create_feed_post(actor,target,p_caption);
  update public.feed_post set post_date=p_date where id=(result->>'id')::uuid;
  return result;
end $$;
create function public.update_feed_post_date(actor uuid, target uuid, p_id uuid, p_date date) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare post public.feed_post%rowtype;
begin
  perform public.require_member(actor,target);
  if p_date is null then raise exception 'INVALID_REQUEST'; end if;
  update public.feed_post f set post_date=p_date where f.id=p_id and f.space_id=target and f.created_by=actor and f.ready_at is not null and f.deleted_at is null returning f.* into post;
  if not found then raise exception 'NOT_FOUND'; end if;
  return public.feed_post_json(post,actor);
end $$;
create function public.list_feed_posts_dated(actor uuid, target uuid, p_before_date date, p_before_id uuid, p_month date, p_limit integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(actor,target);
  return (select coalesce(jsonb_agg(public.feed_post_json(page.f,actor) order by (page.f).post_date desc,(page.f).id desc),'[]'::jsonb) from (
    select f from public.feed_post f where f.space_id=target and f.ready_at is not null and f.deleted_at is null
      and (p_month is null or (f.post_date >= p_month and f.post_date < (p_month + interval '1 month')::date))
      and (p_before_date is null or (f.post_date,f.id)<(p_before_date,p_before_id))
    order by f.post_date desc,f.id desc limit least(greatest(coalesce(p_limit,1),1),51)) page);
end $$;
revoke all on function public.create_feed_post_dated(uuid,uuid,text,date), public.update_feed_post_date(uuid,uuid,uuid,date), public.list_feed_posts_dated(uuid,uuid,date,uuid,date,integer) from public, anon, authenticated;
grant execute on function public.create_feed_post_dated(uuid,uuid,text,date), public.update_feed_post_date(uuid,uuid,uuid,date), public.list_feed_posts_dated(uuid,uuid,date,uuid,date,integer) to service_role;
