-- Same trigger words and substring match as CHAT pause triggers in @couch/core.
create function private.pause_on_message() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.user_id is not null and lower(new.body) ~ '(wait|brb|sandali)' then
    -- Not the sender's own player action, so their devices must apply it too.
    perform set_config('couch.system_change', 'on', true);
    update public.rooms r set
      playback_status = 'paused',
      position_seconds = r.position_seconds
        + greatest(0, extract(epoch from clock_timestamp() - r.playback_updated_at)),
      playback_updated_at = clock_timestamp()
    where r.code = new.room_code and r.playback_status = 'playing';
    perform set_config('couch.system_change', 'off', true);
  end if;
  return null;
end;
$$;

create trigger messages_pause
after insert on public.messages
for each row execute function private.pause_on_message();

create or replace function private.announce_playback() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform realtime.send(
    jsonb_build_object(
      'status', new.playback_status,
      'timestamp', new.position_seconds,
      'updatedAt', extract(epoch from new.playback_updated_at) * 1000,
      'by', case when current_setting('couch.system_change', true) = 'on' then null else auth.uid() end
    ),
    'playback', 'room:' || new.code, true
  );
  return null;
end;
$$;

create function public.log_playback(code text, action text, position_seconds double precision)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  name text := private.member_name(log_playback.code);
  verb text := case log_playback.action
    when 'play' then 'resumed playback'
    when 'pause' then 'paused playback'
    when 'seek' then 'changed the playback time'
  end;
  total bigint := floor(greatest(0, log_playback.position_seconds));
  clock text := case when total >= 3600
    then total / 3600 || ':' || lpad((total % 3600 / 60)::text, 2, '0')
    else (total / 60)::text
  end || ':' || lpad((total % 60)::text, 2, '0');
begin
  if name is null or verb is null then
    raise exception 'Not allowed';
  end if;
  perform private.system_message(log_playback.code, name || ' ' || verb || ' at ' || clock || '.', array[name]);
end;
$$;

create function public.log_media(code text, title text) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  name text := private.member_name(log_media.code);
  media text := left(trim(log_media.title), 200);
begin
  if name is null or coalesce(media, '') = '' then
    raise exception 'Not allowed';
  end if;
  perform private.system_message(log_media.code, name || ' is playing "' || media || '".', array[name]);
end;
$$;

revoke execute on function
  private.pause_on_message(),
  public.log_playback(text, text, double precision),
  public.log_media(text, text)
  from public, anon, authenticated;
grant execute on function
  public.log_playback(text, text, double precision),
  public.log_media(text, text)
  to authenticated;
