-- One event per insert, however many messages were marked, with ids only.
create function private.announce_seen() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('ids', jsonb_agg(distinct message_id)), 'message', 'room:' || room_code, true
  )
  from added
  group by room_code;
  return null;
end;
$$;

revoke execute on function private.announce_seen() from public, anon, authenticated;

create trigger message_seen_announce
after insert on public.message_seen
referencing new table as added
for each statement execute function private.announce_seen();
