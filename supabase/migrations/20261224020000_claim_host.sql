-- Makes the caller host, only if the host is still the one the caller saw.
-- This stops two devices from overwriting each other.
create function public.claim_host(code text, expected_host text) returns boolean
language plpgsql security definer set search_path = ''
as $$
begin
  update public.rooms r
  set host_name = private.member_name(claim_host.code)
  where r.code = claim_host.code
    and r.host_name = claim_host.expected_host
    and private.member_name(claim_host.code) is not null;
  return found;
end;
$$;

revoke execute on function public.claim_host(text, text) from public, anon, authenticated;
grant execute on function public.claim_host(text, text) to authenticated;
