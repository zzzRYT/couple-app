-- rollback: drop trigger feed_post_photo_consent on feed_post, then require_feed_photo_consent, grant_feed_photo_consent, has_feed_photo_consent and feed_photo_consent_event. A consent row leaves with its auth user (on delete cascade).
create table public.feed_photo_consent_event (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  notice_version text not null,
  occurred_at timestamptz not null default public.app_now(),
  unique(user_id, notice_version)
);
alter table public.feed_photo_consent_event enable row level security;
-- No policy and no grant: the app reads and records its consent only through the feed Edge Function.
revoke all on public.feed_photo_consent_event from anon, authenticated;

create function public.has_feed_photo_consent(actor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists(select 1 from public.feed_photo_consent_event where user_id=actor)
$$;
create function public.grant_feed_photo_consent(actor uuid, notice text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if notice is distinct from 'feed-photo-v1' then raise exception 'INVALID_REQUEST'; end if;
  insert into public.feed_photo_consent_event(user_id,notice_version) values(actor,notice) on conflict do nothing;
end $$;
-- A trigger, so every way a post is made (the dated call and the older undated one) refuses an uploader without consent.
create function public.require_feed_photo_consent() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not public.has_feed_photo_consent(new.created_by) then raise exception 'CONSENT_REQUIRED'; end if;
  return new;
end $$;
create trigger feed_post_photo_consent before insert on public.feed_post for each row execute function public.require_feed_photo_consent();

revoke all on function public.has_feed_photo_consent(uuid), public.grant_feed_photo_consent(uuid,text), public.require_feed_photo_consent() from public, anon, authenticated;
grant execute on function public.has_feed_photo_consent(uuid), public.grant_feed_photo_consent(uuid,text) to service_role;
