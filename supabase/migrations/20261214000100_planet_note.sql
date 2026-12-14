-- rollback: Drop these three functions and public.planet_note. Notes are short-lived couple messages from fixed sets, so no backup is kept.
-- Each person keeps one note for the other: a fixed phrase, a pixel emoji or both (board C15). A new note replaces the old one.
-- The partner sees it the next time they open the planet and may answer once with an emoji. Nothing here sends a notification.
create table public.planet_note (
  space_id uuid not null references public.couple_space(id) on delete cascade,
  author uuid not null references auth.users(id) on delete cascade,
  phrase smallint check (phrase between 0 and 11),
  emoji smallint check (emoji between 0 and 11),
  created_at timestamptz not null default now(),
  seen_at timestamptz,
  reply smallint check (reply between 0 and 11),
  replied_at timestamptz,
  reply_seen_at timestamptz,
  primary key (space_id, author),
  check (phrase is not null or emoji is not null),
  check ((reply is null) = (replied_at is null))
);
alter table public.planet_note enable row level security;
create policy planet_note_read on public.planet_note for select to authenticated using (public.is_space_member(space_id));

create function public.planet_note_leave(target uuid, new_phrase smallint, new_emoji smallint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  if (new_phrase is null and new_emoji is null) or new_phrase not between 0 and 11 or new_emoji not between 0 and 11 then raise exception 'INVALID_NOTE'; end if;
  insert into public.planet_note(space_id, author, phrase, emoji) values (target, auth.uid(), new_phrase, new_emoji)
    on conflict (space_id, author) do update set phrase=excluded.phrase, emoji=excluded.emoji, created_at=now(), seen_at=null, reply=null, replied_at=null, reply_seen_at=null;
end $$;

-- Delivery marks only the version Aroomi showed: the partner's note by its creation time, or the answer to one's own note by its answer time.
-- Anything else (the other pending item, or a note replaced or answered meanwhile) stays unseen and is shown next.
create function public.planet_note_seen(target uuid, kind text, note_author uuid, version timestamptz) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  if kind = 'note' and note_author <> auth.uid() then
    update public.planet_note set seen_at=now() where space_id=target and author=note_author and created_at=version and seen_at is null;
  elsif kind = 'reply' and note_author = auth.uid() then
    update public.planet_note set reply_seen_at=now() where space_id=target and author=note_author and replied_at=version and reply_seen_at is null;
  else
    raise exception 'INVALID_NOTE';
  end if;
end $$;

-- The answer names the note it answers, so it never lands on a newer note that replaced it.
create function public.planet_note_reply(target uuid, note_created timestamptz, new_reply smallint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.planet_lock(target);
  if new_reply is null or new_reply not between 0 and 11 then raise exception 'INVALID_NOTE'; end if;
  update public.planet_note set reply=new_reply, replied_at=now(), seen_at=coalesce(seen_at, now())
    where space_id=target and author<>auth.uid() and created_at=note_created and reply is null;
  if not found then raise exception 'NOT_FOUND'; end if;
end $$;

revoke all on function public.planet_note_leave(uuid,smallint,smallint), public.planet_note_seen(uuid,text,uuid,timestamptz), public.planet_note_reply(uuid,timestamptz,smallint) from public, anon, authenticated;
grant execute on function public.planet_note_leave(uuid,smallint,smallint), public.planet_note_seen(uuid,text,uuid,timestamptz), public.planet_note_reply(uuid,timestamptz,smallint) to authenticated;
