-- One clock for everyone: the database sets every playback time.
create function public.server_time() returns double precision
language sql volatile set search_path = ''
as $$ select extract(epoch from clock_timestamp()) * 1000 $$;

-- A null status keeps the current one, which is what a seek does.
create function public.set_playback(code text, position_seconds double precision, status text default null)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if private.member_name(set_playback.code) is null then
    raise exception 'Not a member of this room';
  end if;
  update public.rooms r set
    position_seconds = set_playback.position_seconds,
    playback_status = coalesce(set_playback.status, r.playback_status),
    playback_updated_at = clock_timestamp(),
    last_active_at = now()
  where r.code = set_playback.code;
end;
$$;

-- Members change playback only through the function.
drop policy "members update playback" on public.rooms;
revoke update (playback_status, position_seconds, playback_updated_at) on public.rooms from authenticated;

create function private.announce_playback() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object(
      'status', new.playback_status,
      'timestamp', new.position_seconds,
      'updatedAt', extract(epoch from new.playback_updated_at) * 1000,
      'by', auth.uid()
    ),
    'playback', 'room:' || new.code, true
  );
  return null;
end;
$$;

revoke execute on function
  public.server_time(), public.set_playback(text, double precision, text), private.announce_playback()
  from public, anon, authenticated;
grant execute on function
  public.server_time(), public.set_playback(text, double precision, text)
  to authenticated;

create trigger rooms_announce_playback
after update of playback_updated_at on public.rooms
for each row execute function private.announce_playback();
