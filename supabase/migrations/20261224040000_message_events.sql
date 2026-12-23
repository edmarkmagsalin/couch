-- Tells the room about a new message. Only the id is sent: clients read the
-- message itself from the table, so a forged event can't fake its content.
create function private.announce_message() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object('id', new.id), 'message', 'room:' || new.room_code, true
  );
  return null;
end;
$$;

revoke execute on function private.announce_message() from public, anon, authenticated;

create trigger messages_announce
after insert on public.messages
for each row execute function private.announce_message();
