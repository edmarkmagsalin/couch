-- Structured details for announcements. Clients can't insert it.
alter table public.messages add column data jsonb;

create function private.clock(seconds double precision) returns text
language sql immutable strict set search_path = ''
as $$
  select case when t >= 3600
      then t / 3600 || ':' || lpad((t % 3600 / 60)::text, 2, '0')
      else (t / 60)::text
    end || ':' || lpad((t % 60)::text, 2, '0')
  from (select floor(greatest(0, seconds))::bigint as t) s;
$$;

create function private.is_member_name(code text, name text) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.room_members m where m.room_code = code and m.username = name);
$$;

-- positions: [{"username": "Ana", "timestamp": 12.5 or null}]
create function public.log_positions(code text, positions jsonb, sync_target text, on_demand boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  heading text := case when log_positions.on_demand
    then 'Playback time check' else 'Status check every 5 mins' end;
  host text;
  lines text;
  names text[];
begin
  if private.member_name(log_positions.code) is null then
    raise exception 'Not a member of this room';
  end if;
  -- Locks the room, so two host devices can't both post the timed check.
  select r.host_name into host from public.rooms r where r.code = log_positions.code for update;
  if not log_positions.on_demand and exists (
    select 1 from public.messages m
    where m.room_code = log_positions.code and m.data ->> 'heading' = heading
      and m.created_at > now() - interval '270 seconds'
  ) then
    return;
  end if;

  select
    string_agg(
      p.username || case when p.username = host then ' (host)' else '' end || ': '
        || coalesce(private.clock(p."timestamp"), 'unavailable'),
      E'\n' order by p.n),
    array_agg(p.username order by p.n)
  into lines, names
  from (
    select item ->> 'username' as username, (item ->> 'timestamp')::double precision as "timestamp", n
    from jsonb_array_elements(log_positions.positions) with ordinality as e(item, n)
  ) p
  where private.is_member_name(log_positions.code, p.username);

  if names is null then return; end if;

  insert into public.messages (room_code, sender, body, highlighted_usernames, data)
  values (
    log_positions.code, 'System', left(heading || E'\n' || lines, 2000), names,
    jsonb_build_object(
      'kind', 'positions', 'heading', heading,
      'syncTarget', log_positions.sync_target, 'positions', log_positions.positions
    )
  );
end;
$$;

create function public.sync_room(code text, username text, position_seconds double precision)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if private.member_name(sync_room.code) is null
    or not private.is_member_name(sync_room.code, sync_room.username)
  then
    raise exception 'Not allowed';
  end if;
  -- Everyone applies this, including the device that asked.
  perform set_config('couch.system_change', 'on', true);
  update public.rooms r set
    playback_status = 'playing',
    position_seconds = sync_room.position_seconds,
    playback_updated_at = clock_timestamp(),
    last_active_at = now()
  where r.code = sync_room.code;
  perform set_config('couch.system_change', 'off', true);
  perform private.system_message(
    sync_room.code,
    'Everyone synced to ' || sync_room.username || ' and started playback at '
      || private.clock(sync_room.position_seconds) || '.',
    array[sync_room.username]
  );
end;
$$;

revoke execute on function
  private.clock(double precision), private.is_member_name(text, text),
  public.log_positions(text, jsonb, text, boolean), public.sync_room(text, text, double precision)
  from public, anon, authenticated;
grant execute on function
  public.log_positions(text, jsonb, text, boolean), public.sync_room(text, text, double precision)
  to authenticated;
