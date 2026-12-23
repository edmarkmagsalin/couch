create table public.rooms (
  code text primary key check (code ~ '^[a-z0-9]{6}$'),
  host_name text not null check (char_length(host_name) between 1 and 80),
  playback_status text not null default 'paused' check (playback_status in ('playing', 'paused')),
  -- Video position in seconds at playback_updated_at.
  position_seconds double precision not null default 0 check (position_seconds >= 0),
  playback_updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  -- Used to expire abandoned rooms (Phase 6).
  last_active_at timestamptz not null default now()
);
create index rooms_last_active_at_idx on public.rooms (last_active_at);

-- One row per signed-in device. Access policies are based on this table.
create table public.room_members (
  room_code text not null references public.rooms (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  username text not null check (char_length(username) between 1 and 80),
  client_type text not null check (client_type in ('extension', 'remote')),
  joined_at timestamptz not null default now(),
  primary key (room_code, user_id)
);
create index room_members_user_id_idx on public.room_members (user_id);

create table public.messages (
  room_code text not null references public.rooms (code) on delete cascade,
  id text not null default gen_random_uuid()::text check (char_length(id) between 1 and 100),
  -- Insert order, so history is stable when times are equal.
  seq bigint generated always as identity,
  -- Null for system messages.
  user_id uuid references auth.users (id) on delete set null,
  sender text not null check (char_length(sender) between 1 and 80),
  body text not null check (char_length(body) <= 2000),
  reply_to jsonb check (jsonb_typeof(reply_to) = 'object' and pg_column_size(reply_to) <= 4096),
  highlighted_usernames text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (room_code, id)
);
create index messages_room_seq_idx on public.messages (room_code, seq desc);
create index messages_user_id_idx on public.messages (user_id);

create table public.message_seen (
  room_code text not null,
  message_id text not null,
  username text not null check (char_length(username) between 1 and 80),
  seen_at timestamptz not null default now(),
  primary key (room_code, message_id, username),
  foreign key (room_code, message_id) references public.messages (room_code, id) on delete cascade
);

-- Deny everything through the API until Phase 5b adds policies.
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_seen enable row level security;

-- Keeps the newest 50 messages per room (CHAT_HISTORY_LIMIT in @couch/core).
create function public.prune_messages() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  delete from public.messages
  where room_code = new.room_code
    and seq <= (
      select seq from public.messages
      where room_code = new.room_code
      order by seq desc
      offset 50 limit 1
    );
  return null;
end;
$$;

create trigger messages_prune
after insert on public.messages
for each row execute function public.prune_messages();
