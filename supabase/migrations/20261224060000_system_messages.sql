-- Written by the database, so members can't post fake system messages.
create function private.system_message(code text, body text, names text[]) returns void
language sql security definer set search_path = ''
as $$
  insert into public.messages (room_code, sender, body, highlighted_usernames)
  values (code, 'System', body, names);
$$;

-- As in v1.18, remotes joining or leaving are not announced.
create function private.announce_member() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  member public.room_members := case when tg_op = 'INSERT' then new else old end;
begin
  -- The room is already gone when members are removed along with it.
  if member.client_type = 'extension'
    and exists (select 1 from public.rooms where code = member.room_code)
  then
    perform private.system_message(
      member.room_code,
      member.username || case when tg_op = 'INSERT' then ' joined the party.' else ' left the party.' end,
      array[member.username]
    );
  end if;
  return null;
end;
$$;

create function private.announce_host() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform private.system_message(
    new.code, new.host_name || ' is now the room host.', array[new.host_name]
  );
  return null;
end;
$$;

revoke execute on function
  private.system_message(text, text, text[]), private.announce_member(), private.announce_host()
  from public, anon, authenticated;

create trigger room_members_announce
after insert or delete on public.room_members
for each row execute function private.announce_member();

create trigger rooms_announce_host
after update of host_name on public.rooms
for each row when (old.host_name is distinct from new.host_name)
execute function private.announce_host();
