-- Mistlecroft database, as applied to the Supabase project dczcuklexllvrnoniecw (migrations mistlecroft_core and mistlecroft_hosting).
-- For reference and for rebuilding from scratch. Do not re-run it on the live project.

-- ===== mistlecroft_core: rooms + an append-only action log replayed by every phone =====
create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z]{4}$'),
  created_at timestamptz not null default now(),
  seed bigint not null default (floor(random() * 9007199254740991))::bigint,
  version int not null default 1
);

create table if not exists public.actions (
  room_id uuid not null references public.rooms(id) on delete cascade,
  seq int not null,
  player_id text not null check (char_length(player_id) between 4 and 64),
  kind text not null check (char_length(kind) between 1 and 40),
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 16384),
  entropy bigint not null,
  created_at timestamptz not null default now(),
  primary key (room_id, seq)
);
create index if not exists actions_room_seq on public.actions (room_id, seq);

-- Append an action atomically: the server assigns the next sequence number and fresh randomness.
create or replace function public.append_action(p_room uuid, p_player text, p_kind text, p_payload jsonb)
returns table (seq int, entropy bigint, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare n int; e bigint; t timestamptz;
begin
  if not exists (select 1 from public.rooms r where r.id = p_room) then raise exception 'room not found'; end if;
  perform pg_advisory_xact_lock(hashtext(p_room::text));
  select coalesce(max(a.seq), 0) + 1 into n from public.actions a where a.room_id = p_room;
  if n > 20000 then raise exception 'room is full'; end if;
  e := (floor(random() * 9007199254740991))::bigint;
  insert into public.actions(room_id, seq, player_id, kind, payload, entropy)
    values (p_room, n, p_player, p_kind, coalesce(p_payload, '{}'::jsonb), e)
    returning actions.created_at into t;
  return query select n, e, t;
end $$;

-- Create a room with a fresh 4-letter code.
create or replace function public.create_room()
returns table (id uuid, code text, seed bigint)
language plpgsql security definer set search_path = public as $$
declare c text; i int := 0; r public.rooms;
begin
  loop
    c := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ', 1 + floor(random() * 24)::int, 1), '') from generate_series(1, 4));
    begin
      insert into public.rooms(code) values (c) returning * into r;
      exit;
    exception when unique_violation then
      i := i + 1; if i > 50 then raise exception 'could not allocate a room code'; end if;
    end;
  end loop;
  return query select r.id, r.code, r.seed;
end $$;

alter table public.rooms enable row level security;
alter table public.actions enable row level security;
-- Anyone can read rooms and actions (rooms are found by their 4-letter code); writes only through the functions above.
create policy rooms_read on public.rooms for select to anon, authenticated using (true);
create policy actions_read on public.actions for select to anon, authenticated using (true);
revoke insert, update, delete on public.rooms, public.actions from anon, authenticated;
grant execute on function public.append_action(uuid, text, text, jsonb) to anon, authenticated;
grant execute on function public.create_room() to anon, authenticated;
alter publication supabase_realtime add table public.actions;

-- ===== mistlecroft_hosting: no longer used now that Vercel serves the code and art =====
insert into storage.buckets (id, name, public, file_size_limit) values ('mc', 'mc', true, 10485760)
on conflict (id) do update set public = true, file_size_limit = 10485760;
create table if not exists public.releases (
  version text primary key check (version ~ '^[a-z0-9._-]{1,40}$'),
  created_at timestamptz not null default now(),
  notes text
);
alter table public.releases enable row level security;
create policy releases_read on public.releases for select to anon, authenticated using (true);
revoke insert, update, delete on public.releases from anon, authenticated;
