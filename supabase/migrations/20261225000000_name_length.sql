-- Names are 1 to 15 characters and not blank (NAME_MAX_LENGTH in @couch/core).
-- Message senders need no rule of their own: policies tie them to a member's name.

-- Shorten existing names first, the same way in both tables so hosts still match.
update public.room_members
set username = coalesce(nullif(btrim(left(btrim(username), 15)), ''), 'Guest')
where char_length(username) > 15 or btrim(username) = '';

update public.rooms
set host_name = coalesce(nullif(btrim(left(btrim(host_name), 15)), ''), 'Guest')
where char_length(host_name) > 15 or btrim(host_name) = '';

alter table public.room_members
  drop constraint room_members_username_check,
  add constraint room_members_username_check
    check (char_length(username) <= 15 and btrim(username) <> '');

alter table public.rooms
  drop constraint rooms_host_name_check,
  add constraint rooms_host_name_check
    check (char_length(host_name) <= 15 and btrim(host_name) <> '');
