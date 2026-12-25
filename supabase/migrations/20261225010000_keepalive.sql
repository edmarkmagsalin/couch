-- Called once a day so a quiet Free project isn't paused. It reads a real table,
-- because a function that only returns a constant may not count as activity.
-- `anon` can run it, but it always returns true and shows nothing about any room.
create function public.keepalive() returns boolean
language sql stable security definer set search_path = ''
as $$
  select count(*) >= 0 from public.rooms;
$$;

revoke execute on function public.keepalive() from public, anon, authenticated;
grant execute on function public.keepalive() to anon;
