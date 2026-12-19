-- =====================================================================
-- DropBoxy Supabase Schema + RLS + Author Token + Room Password Protection
-- Paste this entire script into Supabase Dashboard -> SQL Editor -> Run
-- Safe to re-run if you already executed an earlier version.
-- =====================================================================

-- Enable bcrypt password hashing (Supabase stores extensions in `extensions`)
create extension if not exists pgcrypto with schema extensions;

-- 1. Tables
create table if not exists public.rooms (
  id text primary key,
  owner_token text not null,
  password_hash text,
  created_at timestamptz not null default now()
);

-- Upgrade existing table if created before password feature
alter table public.rooms
  add column if not exists password_hash text;

create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms(id) on delete cascade,
  file_name text not null,
  storage_path text not null,
  file_url text not null,
  folder_path text not null default '/',
  size_bytes bigint not null default 0,
  mime_type text not null default 'application/octet-stream',
  created_at timestamptz not null default now()
);

-- Upgrade existing files table if created from an older SQL snippet
alter table public.files
  add column if not exists mime_type text not null default 'application/octet-stream';
alter table public.files
  add column if not exists folder_path text not null default '/';
alter table public.files
  add column if not exists size_bytes bigint not null default 0;

create index if not exists idx_files_room_id on public.files(room_id);

-- 2. Row Level Security (RLS)
alter table public.rooms enable row level security;
alter table public.files enable row level security;

-- Hide owner_token AND password_hash from direct public SELECT on rooms
revoke select on public.rooms from anon, authenticated;
grant select (id, created_at) on public.rooms to anon, authenticated;

-- Rooms policies (use RPCs below to create/delete rooms or change password)
drop policy if exists "Anyone can check if a room exists" on public.rooms;
create policy "Anyone can check if a room exists"
  on public.rooms for select
  to anon, authenticated
  using (true);

drop policy if exists "Anyone can create a room" on public.rooms;

-- Helper used by files RLS without exposing rooms.password_hash
create or replace function public.is_room_unlocked(p_room_id text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.rooms
    where id = p_room_id
      and password_hash is null
  );
$$;

grant execute on function public.is_room_unlocked(text) to anon, authenticated;

-- Files policies: direct SELECT only works for unlocked rooms.
-- Locked rooms must fetch/add files through password-checked RPCs below.
drop policy if exists "Anyone can view files in a room" on public.files;
drop policy if exists "Public read files in unlocked rooms" on public.files;
create policy "Public read files in unlocked rooms"
  on public.files for select
  to anon, authenticated
  using (public.is_room_unlocked(room_id));

drop policy if exists "Anyone can upload file metadata to a room" on public.files;

-- 3. Secure RPC functions (server-side owner_token & bcrypt password checks)

create or replace function public.get_room_info(p_room_id text)
returns table (
  id text,
  created_at timestamptz,
  is_locked boolean
)
language sql
security definer
set search_path = public
as $$
  select r.id, r.created_at, (r.password_hash is not null) as is_locked
  from public.rooms r
  where r.id = p_room_id;
$$;

create or replace function public.create_room(
  p_room_id text,
  p_owner_token text,
  p_password text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
  v_inserted int;
begin
  if char_length(coalesce(p_room_id, '')) = 0 then
    raise exception 'Room ID is required';
  end if;

  if char_length(coalesce(p_owner_token, '')) < 16 then
    raise exception 'Invalid owner token';
  end if;

  if nullif(trim(coalesce(p_password, '')), '') is not null then
    v_hash := crypt(trim(p_password), gen_salt('bf'));
  else
    v_hash := null;
  end if;

  insert into public.rooms (id, owner_token, password_hash)
  values (p_room_id, p_owner_token, v_hash)
  on conflict (id) do nothing;

  get diagnostics v_inserted = row_count;
  return v_inserted > 0;
end;
$$;

create or replace function public.is_room_owner(p_room_id text, p_owner_token text)
returns boolean
language sql
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.rooms
    where id = p_room_id
      and owner_token = p_owner_token
  );
$$;

-- Only the room author can set, change, or remove (pass empty/null) the password
create or replace function public.set_room_password_with_token(
  p_room_id text,
  p_owner_token text,
  p_password text
)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_hash text;
begin
  if not exists (
    select 1 from public.rooms
    where id = p_room_id and owner_token = p_owner_token
  ) then
    raise exception 'Unauthorized: only the room author can change the password';
  end if;

  if nullif(trim(coalesce(p_password, '')), '') is not null then
    v_hash := crypt(trim(p_password), gen_salt('bf'));
  else
    v_hash := null;
  end if;

  update public.rooms
  set password_hash = v_hash
  where id = p_room_id;

  return v_hash is not null;
end;
$$;

create or replace function public.verify_room_password(
  p_room_id text,
  p_password text
)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.rooms
    where id = p_room_id
      and (
        password_hash is null
        or password_hash = crypt(coalesce(trim(p_password), ''), password_hash)
      )
  );
$$;

-- Internal helper: caller has access if room is unlocked, is author, or has valid password
create or replace function public.can_access_room(
  p_room_id text,
  p_password text default null,
  p_owner_token text default null
)
returns boolean
language sql
security definer
set search_path = public, extensions
as $$
  select exists (
    select 1
    from public.rooms r
    where r.id = p_room_id
      and (
        r.password_hash is null
        or (p_owner_token is not null and r.owner_token = p_owner_token)
        or (p_password is not null and r.password_hash = crypt(trim(p_password), r.password_hash))
      )
  );
$$;

create or replace function public.get_room_files(
  p_room_id text,
  p_password text default null,
  p_owner_token text default null
)
returns setof public.files
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not public.can_access_room(p_room_id, p_password, p_owner_token) then
    raise exception 'Password required';
  end if;

  return query
    select *
    from public.files
    where room_id = p_room_id
    order by created_at desc;
end;
$$;

create or replace function public.add_file_to_room(
  p_room_id text,
  p_file_name text,
  p_storage_path text,
  p_file_url text,
  p_folder_path text default '/',
  p_size_bytes bigint default 0,
  p_mime_type text default 'application/octet-stream',
  p_password text default null,
  p_owner_token text default null
)
returns public.files
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_row public.files;
begin
  if not public.can_access_room(p_room_id, p_password, p_owner_token) then
    raise exception 'Password required to upload files';
  end if;

  insert into public.files (
    room_id,
    file_name,
    storage_path,
    file_url,
    folder_path,
    size_bytes,
    mime_type
  )
  values (
    p_room_id,
    p_file_name,
    p_storage_path,
    p_file_url,
    coalesce(nullif(p_folder_path, ''), '/'),
    coalesce(p_size_bytes, 0),
    coalesce(nullif(p_mime_type, ''), 'application/octet-stream')
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.delete_file_with_token(p_file_id uuid, p_owner_token text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_storage_path text;
begin
  select f.storage_path
    into v_storage_path
    from public.files f
    join public.rooms r on r.id = f.room_id
   where f.id = p_file_id
     and r.owner_token = p_owner_token;

  if v_storage_path is null then
    raise exception 'Unauthorized or file not found';
  end if;

  delete from public.files where id = p_file_id;
  return v_storage_path;
end;
$$;

create or replace function public.delete_room_with_token(p_room_id text, p_owner_token text)
returns text[]
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paths text[];
begin
  if not exists (
    select 1 from public.rooms
     where id = p_room_id and owner_token = p_owner_token
  ) then
    raise exception 'Unauthorized or room not found';
  end if;

  select coalesce(array_agg(storage_path), array[]::text[])
    into v_paths
    from public.files
   where room_id = p_room_id;

  -- ON DELETE CASCADE automatically removes rows in public.files
  delete from public.rooms where id = p_room_id;
  return v_paths;
end;
$$;

grant execute on function public.get_room_info(text) to anon, authenticated;
grant execute on function public.create_room(text, text, text) to anon, authenticated;
grant execute on function public.is_room_owner(text, text) to anon, authenticated;
grant execute on function public.set_room_password_with_token(text, text, text) to anon, authenticated;
grant execute on function public.verify_room_password(text, text) to anon, authenticated;
grant execute on function public.can_access_room(text, text, text) to anon, authenticated;
grant execute on function public.get_room_files(text, text, text) to anon, authenticated;
grant execute on function public.add_file_to_room(text, text, text, text, text, bigint, text, text, text) to anon, authenticated;
grant execute on function public.delete_file_with_token(uuid, text) to anon, authenticated;
grant execute on function public.delete_room_with_token(text, text) to anon, authenticated;

-- 4. Enable Realtime replication
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'files'
  ) then
    alter publication supabase_realtime add table public.files;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'rooms'
  ) then
    alter publication supabase_realtime add table public.rooms;
  end if;
end $$;

-- 5. Storage bucket "room-files" (public read + MVP upload/delete policies)
-- Note: For production hardening with locked rooms, switch this bucket to private
-- and issue signed URLs + delete via a Supabase Edge Function.
insert into storage.buckets (id, name, public)
values ('room-files', 'room-files', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read room-files" on storage.objects;
create policy "Public read room-files"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'room-files');

drop policy if exists "Public upload room-files" on storage.objects;
create policy "Public upload room-files"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'room-files');

drop policy if exists "Public delete room-files" on storage.objects;
create policy "Public delete room-files"
  on storage.objects for delete
  to anon, authenticated
  using (bucket_id = 'room-files');
