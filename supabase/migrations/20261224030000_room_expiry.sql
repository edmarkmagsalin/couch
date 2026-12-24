create extension if not exists pg_cron;

-- Sets the activity time with the database clock.
create function public.touch_room(code text) returns void
language sql security definer set search_path = ''
as $$
  update public.rooms r set last_active_at = now()
  where r.code = touch_room.code and private.member_name(touch_room.code) is not null;
$$;

-- Members no longer write the time themselves.
revoke update (last_active_at) on public.rooms from authenticated;

-- Members, messages and seen marks are removed with the room.
create function private.expire_rooms() returns void
language sql security definer set search_path = ''
as $$
  delete from public.rooms where last_active_at < now() - interval '24 hours';
$$;

revoke execute on function public.touch_room(text), private.expire_rooms()
  from public, anon, authenticated;
grant execute on function public.touch_room(text) to authenticated;

select cron.schedule('expire-rooms', '0 * * * *', 'select private.expire_rooms()');
