-- deletion-policy: feed_post_photo rows cascade with their post, and their objects sit under <spaceId>/feed/ like the first photo, so the space purge, a post delete and the lifecycle sweep remove them with it.
-- rollback: remove the objects of every feed_post_photo row, drop create_feed_post_photos, pending_feed_post_photos, finish_feed_post_photos and feed_post_photo_paths, restore feed_post_json from 20261130000200 and due_feed_photo_removals from 20261129000100, then drop feed_post_photo and the tags, place, weather and mood columns.
-- A post holds an ordered list of photos: the first stays on feed_post (photo_path and its size), so every older post and older app keeps working, and the rest are feed_post_photo rows at positions 1-9.
-- The app uploads each photo straight to Storage with a signed upload URL; the feed Edge Function only checks size and type and strips metadata before the post becomes ready.
create table public.feed_post_photo (
  post_id uuid not null references public.feed_post(id) on delete cascade,
  position smallint not null check (position between 1 and 9),
  photo_path text not null unique,
  photo_bytes integer check (photo_bytes>0),
  photo_width integer check (photo_width>0),
  photo_height integer check (photo_height>0),
  primary key (post_id,position)
);
-- No policy and no grant, like feed_post: only the feed Edge Function reads and writes it.
alter table public.feed_post_photo enable row level security;
revoke all on public.feed_post_photo from anon, authenticated;

-- Tags are stored lowercase without '#', so a later search matches them exactly through the index.
alter table public.feed_post
  add column tags text[] not null default '{}' check (cardinality(tags)<=10),
  add column place text check (place=btrim(place) and char_length(place) between 1 and 40),
  add column weather text check (weather in ('sunny','cloudy','rainy','snowy','windy')),
  add column mood text check (mood in ('happy','love','calm','excited','tired','sad'));
create index feed_post_tags on public.feed_post using gin(tags) where ready_at is not null and deleted_at is null;

create or replace function public.feed_post_json(post public.feed_post, actor uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id',post.id,'authorId',post.created_by,'caption',post.caption,'path',post.photo_path,'width',post.photo_width,'height',post.photo_height,'createdAt',post.created_at,'postDate',post.post_date,
    'photos',coalesce((select jsonb_agg(jsonb_build_object('path',p.photo_path,'width',p.photo_width,'height',p.photo_height) order by p.position) from public.feed_post_photo p where p.post_id=post.id),'[]'::jsonb),
    'tags',to_jsonb(post.tags),'place',post.place,'weather',post.weather,'mood',post.mood,
    'likeCount',(select count(*) from public.feed_like l where l.post_id=post.id),
    'likedByMe',exists(select 1 from public.feed_like l where l.post_id=post.id and l.user_id=actor),
    'commentCount',(select count(*) from public.feed_comment c where c.post_id=post.id))
$$;

-- Makes the pending post and a row per extra photo; returns every object path in order, the first photo's first.
create function public.create_feed_post_photos(actor uuid, target uuid, p_caption text, p_date date, p_count integer, p_tags text[], p_place text, p_weather text, p_mood text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare result jsonb; new_id uuid;
begin
  if p_count is null or p_count not between 1 and 10 or p_tags is null or cardinality(p_tags)>10
    or exists(select 1 from unnest(p_tags) t where t is null or char_length(t) not between 1 and 30 or t ~ '[[:space:]#]' or t<>lower(t))
    or cardinality(p_tags)<>(select count(distinct t) from unnest(p_tags) t) then raise exception 'INVALID_REQUEST'; end if;
  result := public.create_feed_post_dated(actor,target,p_caption,p_date);
  new_id := (result->>'id')::uuid;
  update public.feed_post f set tags=p_tags,place=nullif(btrim(p_place),''),weather=p_weather,mood=p_mood where f.id=new_id;
  insert into public.feed_post_photo(post_id,position,photo_path) select new_id,g,target::text||'/feed/'||new_id::text||'-'||g::text||'.jpg' from generate_series(1,p_count-1) g;
  return jsonb_build_object('id',new_id,'paths',public.feed_post_photo_paths(new_id));
end $$;
-- Every object path of a post, the first photo's first; the caller has already checked who may touch it.
create function public.feed_post_photo_paths(p_id uuid) returns text[]
language sql stable security definer set search_path = '' as $$
  select array[f.photo_path] || array(select p.photo_path from public.feed_post_photo p where p.post_id=f.id order by p.position) from public.feed_post f where f.id=p_id
$$;
-- The object paths of the actor's own post that is still waiting for its photos.
create function public.pending_feed_post_photos(actor uuid, target uuid, p_id uuid) returns text[]
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_member(actor,target);
  if not exists(select 1 from public.feed_post f where f.id=p_id and f.space_id=target and f.created_by=actor and f.ready_at is null and f.deleted_at is null) then raise exception 'NOT_FOUND'; end if;
  return public.feed_post_photo_paths(p_id);
end $$;
-- `p_photos` is one {bytes,width,height} per photo in order; the post becomes ready only with every size, in one statement.
create function public.finish_feed_post_photos(actor uuid, target uuid, p_id uuid, p_photos jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(p_photos) is distinct from 'array' or jsonb_array_length(p_photos)<>1+(select count(*) from public.feed_post_photo p where p.post_id=p_id)
    or exists(select 1 from jsonb_array_elements(p_photos) x where x->>'bytes' is null or x->>'width' is null or x->>'height' is null) then raise exception 'INVALID_REQUEST'; end if;
  update public.feed_post_photo p set photo_bytes=(e.x->>'bytes')::integer,photo_width=(e.x->>'width')::integer,photo_height=(e.x->>'height')::integer
    from jsonb_array_elements(p_photos) with ordinality e(x,n) where p.post_id=p_id and p.position=e.n-1 and e.n>1;
  return public.finish_feed_post(actor,target,p_id,(p_photos->0->>'bytes')::integer,(p_photos->0->>'width')::integer,(p_photos->0->>'height')::integer);
end $$;
-- One row per object, every object of a due post together, so the sweep removes a post's photos before its row.
create or replace function public.due_feed_photo_removals(at timestamptz, max_count integer default 100) returns table(post_id uuid, object_path text)
language sql security definer set search_path = '' as $$
  select due.id, unnest(public.feed_post_photo_paths(due.id)) from (
    select f.id, f.created_at from public.feed_post f where f.deleted_at is not null or (f.ready_at is null and f.created_at<=at-interval '1 hour') order by f.created_at limit max_count) due
  order by due.created_at, due.id
$$;

revoke all on function public.create_feed_post_photos(uuid,uuid,text,date,integer,text[],text,text,text), public.feed_post_photo_paths(uuid),
  public.pending_feed_post_photos(uuid,uuid,uuid), public.finish_feed_post_photos(uuid,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.create_feed_post_photos(uuid,uuid,text,date,integer,text[],text,text,text), public.feed_post_photo_paths(uuid),
  public.pending_feed_post_photos(uuid,uuid,uuid), public.finish_feed_post_photos(uuid,uuid,uuid,jsonb) to service_role;
