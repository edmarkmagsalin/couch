-- Anonymous users get the `authenticated` role. `anon` (not signed in) gets nothing.
revoke all on public.rooms, public.room_members, public.messages, public.message_seen
  from anon, authenticated;

create schema private;
grant usage on schema private to authenticated;

-- Security definer, so policies on room_members don't recurse.
create function private.member_name(code text) returns text
language sql stable security definer set search_path = ''
as $$
  select username from public.room_members
  where room_code = code and user_id = (select auth.uid());
$$;

-- Creating and joining go through functions: outsiders can't read any table.
create function private.add_member(code text, username text, client_type text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if lower(trim(add_member.username)) = 'system' then
    raise exception 'This name is reserved';
  end if;
  insert into public.room_members (room_code, user_id, username, client_type)
  values (add_member.code, auth.uid(), trim(add_member.username), add_member.client_type)
  on conflict (room_code, user_id)
  do update set username = excluded.username, client_type = excluded.client_type;
  update public.rooms r set last_active_at = now() where r.code = add_member.code;
end;
$$;

create function public.create_room(code text, username text, client_type text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into public.rooms (code, host_name) values (create_room.code, trim(create_room.username));
  perform private.add_member(create_room.code, create_room.username, create_room.client_type);
end;
$$;

create function public.join_room(code text, username text, client_type text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if not exists (select 1 from public.rooms r where r.code = join_room.code) then
    raise exception 'Room does not exist';
  end if;
  perform private.add_member(join_room.code, join_room.username, join_room.client_type);
end;
$$;

alter function public.prune_messages() security definer;

revoke execute on function
  public.prune_messages(),
  private.member_name(text),
  private.add_member(text, text, text),
  public.create_room(text, text, text),
  public.join_room(text, text, text)
  from public, anon, authenticated;
grant execute on function
  private.member_name(text),
  public.create_room(text, text, text),
  public.join_room(text, text, text)
  to authenticated;

grant select on public.rooms, public.room_members, public.messages, public.message_seen
  to authenticated;
grant update (playback_status, position_seconds, playback_updated_at, last_active_at)
  on public.rooms to authenticated;
grant delete on public.room_members to authenticated;
grant insert (room_code, id, user_id, sender, body, reply_to) on public.messages to authenticated;
grant insert (room_code, message_id, username) on public.message_seen to authenticated;

create policy "members read room" on public.rooms for select to authenticated
  using (private.member_name(code) is not null);
create policy "members update playback" on public.rooms for update to authenticated
  using (private.member_name(code) is not null)
  with check (private.member_name(code) is not null);
create policy "members read members" on public.room_members for select to authenticated
  using (private.member_name(room_code) is not null);
create policy "leave room" on public.room_members for delete to authenticated
  using (user_id = (select auth.uid()));
create policy "members read messages" on public.messages for select to authenticated
  using (private.member_name(room_code) is not null);
create policy "send as yourself" on public.messages for insert to authenticated
  with check (user_id = (select auth.uid()) and sender = private.member_name(room_code));
create policy "members read seen" on public.message_seen for select to authenticated
  using (private.member_name(room_code) is not null);
create policy "mark seen as yourself" on public.message_seen for insert to authenticated
  with check (username = private.member_name(room_code));

-- Private Realtime channels named `room:<code>`, for broadcast and presence.
create policy "members receive" on realtime.messages for select to authenticated
  using (
    extension in ('broadcast', 'presence')
    and private.member_name(substring((select realtime.topic()) from '^room:(.*)$')) is not null
  );
create policy "members send" on realtime.messages for insert to authenticated
  with check (
    extension in ('broadcast', 'presence')
    and private.member_name(substring((select realtime.topic()) from '^room:(.*)$')) is not null
  );
