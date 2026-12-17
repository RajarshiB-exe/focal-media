-- Focal Media hosted portfolio community demo.
-- Run in the Supabase SQL Editor before enabling VITE_COMMUNITY_MODE=supabase.
begin;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text not null check (char_length(display_name) between 1 and 50),
  bio text check (bio is null or char_length(bio) <= 160),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.chat_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists chat_messages_created_at_idx on public.chat_messages (created_at desc);
create index if not exists chat_messages_user_id_idx on public.chat_messages (user_id);

-- Small two-player Tic-Tac-Toe rooms. Clients can read their own room, but
-- all room creation/join/move/leave writes go through validating RPCs below.
create table if not exists public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-F0-9]{10}$'),
  host_id uuid not null references public.profiles(id) on delete cascade,
  guest_id uuid references public.profiles(id) on delete set null,
  board text not null default '.........' check (board ~ '^[.XO]{9}$'),
  next_player uuid references public.profiles(id) on delete set null,
  status text not null default 'waiting' check (status in ('waiting', 'active', 'complete', 'cancelled')),
  winner text check (winner is null or winner in ('X', 'O')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '6 hours'),
  check (guest_id is null or guest_id <> host_id)
);
create index if not exists game_rooms_players_idx on public.game_rooms (host_id, guest_id, status, expires_at);

-- Exactly one small shared room record; only writes via a validating RPC.
create table if not exists public.music_room_state (
  room_id text primary key check (room_id = 'main'),
  spotify_url text check (spotify_url is null or (char_length(spotify_url) <= 300 and spotify_url ~ '^https://open[.]spotify[.]com/(track|album|playlist|episode|show)/[A-Za-z0-9]+([?][^[:space:]]*)?$')),
  playback_state text not null default 'paused' check (playback_state in ('playing', 'paused')),
  position_seconds integer not null default 0 check (position_seconds between 0 and 3600),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.music_room_state (room_id) values ('main') on conflict (room_id) do nothing;

alter table public.profiles enable row level security;
alter table public.chat_messages enable row level security;
alter table public.game_rooms enable row level security;
alter table public.music_room_state enable row level security;

drop policy if exists "Authenticated members can view demo profiles" on public.profiles;
create policy "Authenticated members can view demo profiles"
  on public.profiles for select to authenticated using (true);
drop policy if exists "Members can update only their own profile" on public.profiles;
create policy "Members can update only their own profile"
  on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

drop policy if exists "Authenticated members can read demo chat" on public.chat_messages;
create policy "Authenticated members can read demo chat"
  on public.chat_messages for select to authenticated using (true);
drop policy if exists "Members can send chat as themselves" on public.chat_messages;
create policy "Members can send chat as themselves"
  on public.chat_messages for insert to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Players can view only their game rooms" on public.game_rooms;
create policy "Players can view only their game rooms"
  on public.game_rooms for select to authenticated
  using ((select auth.uid()) in (host_id, guest_id) and expires_at > now());
drop policy if exists "Authenticated members can read shared music state" on public.music_room_state;
create policy "Authenticated members can read shared music state"
  on public.music_room_state for select to authenticated using (room_id = 'main');

revoke all on public.profiles, public.chat_messages, public.game_rooms, public.music_room_state from public, anon;
grant select on public.profiles to authenticated;
grant update (username, display_name, bio) on public.profiles to authenticated;
grant select on public.chat_messages to authenticated;
grant insert (user_id, body) on public.chat_messages to authenticated;
grant select on public.game_rooms, public.music_room_state to authenticated;

create or replace function public.enforce_demo_chat_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is distinct from auth.uid() then
    raise exception 'Messages must be sent as the signed-in member.' using errcode = '42501';
  end if;
  perform id from public.profiles where id = new.user_id for update;
  if exists (select 1 from public.chat_messages where user_id = new.user_id and created_at > now() - interval '1 second') then
    raise exception 'Please wait a moment before sending another message.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists demo_chat_rate_limit on public.chat_messages;
create trigger demo_chat_rate_limit before insert on public.chat_messages
  for each row execute function public.enforce_demo_chat_rate_limit();
revoke all on function public.enforce_demo_chat_rate_limit() from public, anon;

create or replace function public.handle_new_focal_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
  safe_username text;
  requested_name text;
begin
  requested_username := lower(coalesce(new.raw_user_meta_data ->> 'username', ''));
  if requested_username !~ '^[a-z0-9_]{3,24}$' then
    requested_username := 'member_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;
  safe_username := requested_username;
  requested_name := left(coalesce(nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''), requested_username), 50);
  insert into public.profiles (id, username, display_name)
    values (new.id, safe_username, requested_name);
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_focal_profile on auth.users;
create trigger on_auth_user_created_focal_profile
  after insert on auth.users
  for each row execute procedure public.handle_new_focal_user();

create or replace function public.create_ttt_room()
returns public.game_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  new_code text;
  created public.game_rooms%rowtype;
begin
  if uid is null then raise exception 'Sign in to create a game room.' using errcode = '42501'; end if;
  delete from public.game_rooms where expires_at < now() - interval '1 day';
  if (select count(*) from public.game_rooms where (host_id = uid or guest_id = uid)
      and status in ('waiting', 'active') and expires_at > now() and created_at > now() - interval '24 hours') >= 3 then
    raise exception 'You already have the maximum number of recent game rooms.' using errcode = 'P0001';
  end if;
  loop
    new_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
    exit when not exists (select 1 from public.game_rooms where room_code = new_code);
  end loop;
  insert into public.game_rooms (room_code, host_id, next_player)
    values (new_code, uid, uid) returning * into created;
  return created;
end;
$$;

create or replace function public.join_ttt_room(p_room_code text)
returns public.game_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  joined public.game_rooms%rowtype;
begin
  if uid is null then raise exception 'Sign in to join a game room.' using errcode = '42501'; end if;
  select * into joined from public.game_rooms
    where room_code = upper(btrim(p_room_code)) for update;
  if not found or joined.status in ('cancelled', 'complete') or joined.expires_at <= now() then
    raise exception 'That room is unavailable.' using errcode = 'P0001';
  end if;
  -- Let an existing player reconnect with the same code after a refresh/network drop.
  if joined.status = 'active' and uid in (joined.host_id, joined.guest_id) then return joined; end if;
  if joined.status <> 'waiting' or joined.host_id = uid then raise exception 'That room is unavailable.' using errcode = 'P0001'; end if;
  if (select count(*) from public.game_rooms where (host_id = uid or guest_id = uid)
      and status in ('waiting', 'active') and expires_at > now()) >= 3 then
    raise exception 'You already have the maximum number of open game rooms.' using errcode = 'P0001';
  end if;
  update public.game_rooms set guest_id = uid, status = 'active', next_player = host_id
    where id = joined.id returning * into joined;
  return joined;
end;
$$;

create or replace function public.play_ttt_move(p_room_id uuid, p_cell integer)
returns public.game_rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  room public.game_rooms%rowtype;
  mark text;
  next_board text;
  has_winner boolean;
  next_status text;
  next_winner text;
  next_turn uuid;
begin
  if uid is null then raise exception 'Sign in to play.' using errcode = '42501'; end if;
  if p_cell < 0 or p_cell > 8 then raise exception 'Choose a valid board cell.' using errcode = '22023'; end if;
  select * into room from public.game_rooms where id = p_room_id for update;
  if not found or uid not in (room.host_id, room.guest_id) then raise exception 'Game room not found.' using errcode = 'P0001'; end if;
  if room.expires_at <= now() or room.status <> 'active' then raise exception 'This game room is no longer active.' using errcode = 'P0001'; end if;
  if room.next_player <> uid then raise exception 'Wait for the other player to move.' using errcode = 'P0001'; end if;
  mark := case when room.host_id = uid then 'X' else 'O' end;
  if substring(room.board from p_cell + 1 for 1) <> '.' then raise exception 'That cell is already taken.' using errcode = 'P0001'; end if;
  next_board := overlay(room.board placing mark from p_cell + 1 for 1);
  select exists (
    select 1 from (values (1,2,3),(4,5,6),(7,8,9),(1,4,7),(2,5,8),(3,6,9),(1,5,9),(3,5,7)) as line(a,b,c)
    where substring(next_board from a for 1) = mark
      and substring(next_board from b for 1) = mark
      and substring(next_board from c for 1) = mark
  ) into has_winner;
  next_status := case when has_winner or next_board !~ '[.]' then 'complete' else 'active' end;
  next_winner := case when has_winner then mark else null end;
  next_turn := case when uid = room.host_id then room.guest_id else room.host_id end;
  update public.game_rooms set board = next_board, status = next_status, winner = next_winner,
      next_player = next_turn, expires_at = greatest(expires_at, now() + interval '15 minutes')
    where id = room.id returning * into room;
  return room;
end;
$$;

create or replace function public.leave_ttt_room(p_room_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  affected integer;
begin
  if uid is null then raise exception 'Sign in to leave a game room.' using errcode = '42501'; end if;
  update public.game_rooms set status = 'cancelled'
    where id = p_room_id and uid in (host_id, guest_id) and status in ('waiting', 'active');
  get diagnostics affected = row_count;
  if affected = 0 and not exists (select 1 from public.game_rooms where id = p_room_id and uid in (host_id, guest_id)) then
    raise exception 'Game room not found.' using errcode = 'P0001';
  end if;
  return affected > 0;
end;
$$;

create or replace function public.update_music_room_state(p_spotify_url text, p_playback_state text, p_position_seconds integer)
returns public.music_room_state
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  state public.music_room_state%rowtype;
begin
  if uid is null then raise exception 'Sign in to update the music room.' using errcode = '42501'; end if;
  if p_playback_state not in ('playing', 'paused') then raise exception 'Invalid room playback state.' using errcode = '22023'; end if;
  if p_position_seconds < 0 or p_position_seconds > 3600 then raise exception 'Position must be between 0 and 3600 seconds.' using errcode = '22023'; end if;
  if p_spotify_url is not null and (char_length(p_spotify_url) > 300 or p_spotify_url !~ '^https://open[.]spotify[.]com/(track|album|playlist|episode|show)/[A-Za-z0-9]+([?][^[:space:]]*)?$') then
    raise exception 'Use an official Spotify content link.' using errcode = '22023';
  end if;
  select * into state from public.music_room_state where room_id = 'main' for update;
  if state.updated_by is not null and state.updated_at > now() - interval '1 second' then raise exception 'Room updates are briefly rate-limited.' using errcode = 'P0001'; end if;
  update public.music_room_state set spotify_url = p_spotify_url, playback_state = p_playback_state,
      position_seconds = p_position_seconds, updated_by = uid, updated_at = now()
    where room_id = 'main' returning * into state;
  return state;
end;
$$;

revoke all on function public.create_ttt_room() from public, anon;
revoke all on function public.join_ttt_room(text) from public, anon;
revoke all on function public.play_ttt_move(uuid, integer) from public, anon;
revoke all on function public.leave_ttt_room(uuid) from public, anon;
revoke all on function public.update_music_room_state(text, text, integer) from public, anon;
grant execute on function public.create_ttt_room() to authenticated;
grant execute on function public.join_ttt_room(text) to authenticated;
grant execute on function public.play_ttt_move(uuid, integer) to authenticated;
grant execute on function public.leave_ttt_room(uuid) to authenticated;
grant execute on function public.update_music_room_state(text, text, integer) to authenticated;

-- Realtime uses SELECT RLS to limit room changes to authenticated participants.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'game_rooms') then
    alter publication supabase_realtime add table public.game_rooms;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'music_room_state') then
    alter publication supabase_realtime add table public.music_room_state;
  end if;
end $$;

commit;
