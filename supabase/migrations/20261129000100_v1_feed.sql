-- deletion-policy: Feed rows cascade with their space, and the space purge removes every object under <spaceId>/ first. A deleted post is hidden at once; its photo object, then its row, are removed by the request or by the lifecycle sweep.
-- rollback: remove the objects under <spaceId>/feed/, then drop these functions and feed_comment, feed_like, feed_post.
-- The row maps to the photo: bytes live in Storage (home-cover bucket, <spaceId>/feed/<postId>.jpg) and the row keeps the object path and its size.
-- A row exists before its object and outlives it, so no object is ever without a row: pending (ready_at null) -> ready -> deleted (deleted_at set) -> row removed.
create table public.feed_post (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references public.couple_space(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  caption text not null check (caption=btrim(caption) and char_length(caption)<=300),
  photo_path text not null unique,
  photo_bytes integer check (photo_bytes>0),
  photo_width integer check (photo_width>0),
  photo_height integer check (photo_height>0),
  created_at timestamptz not null default public.app_now(),
  ready_at timestamptz,
  deleted_at timestamptz,
  check (ready_at is null or (photo_bytes is not null and photo_width is not null and photo_height is not null))
);
create index feed_post_page on public.feed_post(space_id,created_at desc,id desc) where ready_at is not null and deleted_at is null;
create table public.feed_like (
  post_id uuid not null references public.feed_post(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default public.app_now(),
  primary key (post_id,user_id)
);
create table public.feed_comment (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.feed_post(id) on delete cascade,
  body text not null check (body=btrim(body) and char_length(body) between 1 and 200),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default public.app_now()
);
create index feed_comment_post on public.feed_comment(post_id,created_at,id);
-- No policy and no grant: the app reads and writes the feed only through the feed Edge Function, which signs the photo URLs.
alter table public.feed_post enable row level security;
alter table public.feed_like enable row level security;
alter table public.feed_comment enable row level security;
revoke all on public.feed_post, public.feed_like, public.feed_comment from anon, authenticated;

create function public.feed_post_json(post public.feed_post, actor uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',post.id,'authorId',post.created_by,'caption',post.caption,'path',post.photo_path,'width',post.photo_width,'height',post.photo_height,'createdAt',post.created_at,
    'likeCount',(select count(*) from public.feed_like l where l.post_id=post.id),
    'likedByMe',exists(select 1 from public.feed_like l where l.post_id=post.id and l.user_id=actor),
    'commentCount',(select count(*) from public.feed_comment c where c.post_id=post.id))
$$;
create function public.feed_comment_json(c public.feed_comment) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',c.id,'authorId',c.created_by,'body',c.body,'createdAt',c.created_at)
$$;
create function public.require_feed_post(target uuid, p_post uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select 1 from public.feed_post f where f.id=p_post and f.space_id=target and f.ready_at is not null and f.deleted_at is null) then raise exception 'NOT_FOUND'; end if;
end $$;

create function public.create_feed_post(actor uuid, target uuid, p_caption text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare new_id uuid := gen_random_uuid(); object_path text;
begin
  perform public.require_member(actor,target);
  perform 1 from public.couple_space where id=target for update;
  if p_caption is null or char_length(btrim(p_caption))>300 then raise exception 'INVALID_REQUEST'; end if;
  if (select count(*) from public.feed_post f where f.space_id=target and f.deleted_at is null)>=1000 then raise exception 'INVALID_REQUEST'; end if;
  object_path := target::text || '/feed/' || new_id::text || '.jpg';
  insert into public.feed_post(id,space_id,created_by,caption,photo_path) values(new_id,target,actor,btrim(p_caption),object_path);
  return jsonb_build_object('id',new_id,'path',object_path);
end $$;
create function public.finish_feed_post(actor uuid, target uuid, p_id uuid, p_bytes integer, p_width integer, p_height integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare post public.feed_post%rowtype;
begin
  perform public.require_member(actor,target);
  if p_bytes is null or p_bytes<1 or p_width is null or p_width<1 or p_height is null or p_height<1 then raise exception 'INVALID_REQUEST'; end if;
  update public.feed_post f set photo_bytes=p_bytes,photo_width=p_width,photo_height=p_height,ready_at=public.app_now()
    where f.id=p_id and f.space_id=target and f.created_by=actor and f.ready_at is null and f.deleted_at is null returning f.* into post;
  if not found then raise exception 'NOT_FOUND'; end if;
  return public.feed_post_json(post,actor);
end $$;
-- Newest first, keyset on (created_at,id); the function asks for one row more than it shows to learn whether a next page exists.
create function public.list_feed_posts(actor uuid, target uuid, p_before_at timestamptz, p_before_id uuid, p_limit integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(actor,target);
  return (select coalesce(jsonb_agg(public.feed_post_json(page.f,actor) order by (page.f).created_at desc,(page.f).id desc),'[]'::jsonb) from (
    select f from public.feed_post f where f.space_id=target and f.ready_at is not null and f.deleted_at is null
      and (p_before_at is null or (f.created_at,f.id)<(p_before_at,p_before_id))
    order by f.created_at desc,f.id desc limit least(greatest(coalesce(p_limit,1),1),51)) page);
end $$;
-- Only the writer deletes. It returns the object path so the caller removes the object before the row; repeating it is safe.
create function public.delete_feed_post(actor uuid, target uuid, p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare object_path text;
begin
  perform public.require_member(actor,target);
  update public.feed_post f set deleted_at=coalesce(f.deleted_at,public.app_now()) where f.id=p_id and f.space_id=target and f.created_by=actor returning f.photo_path into object_path;
  if not found then raise exception 'NOT_FOUND'; end if;
  return object_path;
end $$;
-- Deleted posts, and uploads that never finished within an hour, wait here until their object is gone.
create function public.due_feed_photo_removals(at timestamptz, max_count integer default 100) returns table(post_id uuid, object_path text)
language sql security definer set search_path = '' as $$
  select f.id, f.photo_path from public.feed_post f where f.deleted_at is not null or (f.ready_at is null and f.created_at<=at-interval '1 hour') order by f.created_at limit max_count
$$;
create function public.finish_feed_photo_removal(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.feed_post f where f.id=p_id and (f.deleted_at is not null or f.ready_at is null)
$$;

create function public.set_feed_like(actor uuid, target uuid, p_post uuid, p_liked boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(actor,target);
  perform public.require_feed_post(target,p_post);
  if p_liked is null then raise exception 'INVALID_REQUEST'; end if;
  if p_liked then insert into public.feed_like(post_id,user_id) values(p_post,actor) on conflict do nothing;
  else delete from public.feed_like l where l.post_id=p_post and l.user_id=actor; end if;
  return jsonb_build_object('likeCount',(select count(*) from public.feed_like l where l.post_id=p_post),'likedByMe',p_liked);
end $$;
create function public.list_feed_comments(actor uuid, target uuid, p_post uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(actor,target);
  perform public.require_feed_post(target,p_post);
  return (select coalesce(jsonb_agg(public.feed_comment_json(c) order by c.created_at,c.id),'[]'::jsonb) from public.feed_comment c where c.post_id=p_post);
end $$;
create function public.create_feed_comment(actor uuid, target uuid, p_post uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.feed_comment%rowtype;
begin
  perform public.require_member(actor,target);
  perform public.require_feed_post(target,p_post);
  perform 1 from public.feed_post f where f.id=p_post for update;
  if p_body is null or char_length(btrim(p_body)) not between 1 and 200 then raise exception 'INVALID_REQUEST'; end if;
  if (select count(*) from public.feed_comment fc where fc.post_id=p_post)>=200 then raise exception 'INVALID_REQUEST'; end if;
  insert into public.feed_comment(post_id,body,created_by) values(p_post,btrim(p_body),actor) returning * into c;
  return public.feed_comment_json(c);
end $$;
create function public.delete_feed_comment(actor uuid, target uuid, p_post uuid, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(actor,target);
  perform public.require_feed_post(target,p_post);
  delete from public.feed_comment fc where fc.id=p_id and fc.post_id=p_post and fc.created_by=actor;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

revoke all on function public.feed_post_json(public.feed_post,uuid), public.feed_comment_json(public.feed_comment), public.require_feed_post(uuid,uuid),
  public.create_feed_post(uuid,uuid,text), public.finish_feed_post(uuid,uuid,uuid,integer,integer,integer), public.list_feed_posts(uuid,uuid,timestamptz,uuid,integer),
  public.delete_feed_post(uuid,uuid,uuid), public.due_feed_photo_removals(timestamptz,integer), public.finish_feed_photo_removal(uuid),
  public.set_feed_like(uuid,uuid,uuid,boolean), public.list_feed_comments(uuid,uuid,uuid), public.create_feed_comment(uuid,uuid,uuid,text), public.delete_feed_comment(uuid,uuid,uuid,uuid)
  from public, anon, authenticated;
grant execute on function public.create_feed_post(uuid,uuid,text), public.finish_feed_post(uuid,uuid,uuid,integer,integer,integer), public.list_feed_posts(uuid,uuid,timestamptz,uuid,integer),
  public.delete_feed_post(uuid,uuid,uuid), public.due_feed_photo_removals(timestamptz,integer), public.finish_feed_photo_removal(uuid),
  public.set_feed_like(uuid,uuid,uuid,boolean), public.list_feed_comments(uuid,uuid,uuid), public.create_feed_comment(uuid,uuid,uuid,text), public.delete_feed_comment(uuid,uuid,uuid,uuid)
  to service_role;
