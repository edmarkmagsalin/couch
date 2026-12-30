-- One reaction per name per message, like message_seen.
create table public.message_reactions (
  room_code text not null,
  message_id text not null,
  username text not null check (char_length(username) between 1 and 80),
  -- Only the length: the list of emoji lives in @couch/core. Some emoji are several characters.
  emoji text not null check (char_length(emoji) between 1 and 16),
  reacted_at timestamptz not null default now(),
  primary key (room_code, message_id, username),
  foreign key (room_code, message_id) references public.messages (room_code, id) on delete cascade
);
alter table public.message_reactions enable row level security;

revoke all on public.message_reactions from anon, authenticated;
grant select on public.message_reactions to authenticated;
create policy "members read reactions" on public.message_reactions for select to authenticated
  using (private.member_name(room_code) is not null);

-- The only way to write: sets, changes or (with no emoji) removes your own reaction.
create function public.react_to_message(code text, message_id text, emoji text default null) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  name text := private.member_name(react_to_message.code);
begin
  if name is null then raise exception 'You are not in this room'; end if;
  if react_to_message.emoji is null then
    delete from public.message_reactions r
    where r.room_code = react_to_message.code and r.message_id = react_to_message.message_id and r.username = name;
    return;
  end if;
  if not exists (
    select 1 from public.messages m
    where m.room_code = react_to_message.code and m.id = react_to_message.message_id and m.sender <> 'System'
  ) then
    raise exception 'This message can''t take reactions';
  end if;
  insert into public.message_reactions as r (room_code, message_id, username, emoji)
  values (react_to_message.code, react_to_message.message_id, name, react_to_message.emoji)
  on conflict on constraint message_reactions_pkey
  do update set emoji = excluded.emoji, reacted_at = now() where r.emoji <> excluded.emoji;
end;
$$;

revoke execute on function public.react_to_message(text, text, text) from public, anon, authenticated;
grant execute on function public.react_to_message(text, text, text) to authenticated;

-- The same event as a new message, so clients read the message again.
create function private.announce_reaction() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  changed public.message_reactions;
begin
  if tg_op = 'DELETE' then changed := old; else changed := new; end if;
  -- Nothing to read when the reaction went with its message.
  if exists (select 1 from public.messages m where m.room_code = changed.room_code and m.id = changed.message_id) then
    perform realtime.send(
      jsonb_build_object('id', changed.message_id), 'message', 'room:' || changed.room_code, true
    );
  end if;
  return null;
end;
$$;

revoke execute on function private.announce_reaction() from public, anon, authenticated;

create trigger message_reactions_announce
after insert or update or delete on public.message_reactions
for each row execute function private.announce_reaction();
