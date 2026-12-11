-- CHANGE THIS to your Google account (lowercase)
create table admins(email text primary key);
insert into admins values ('you@gmail.com');
alter table admins enable row level security;

create function is_member() returns boolean language sql stable as
$$ select coalesce(auth.jwt()->'app_metadata'->>'provider'='google',false) $$;
create function is_admin() returns boolean language sql stable security definer set search_path=public as
$$ select is_member() and exists(select 1 from admins where email=auth.jwt()->>'email') $$;

create table tracks(id uuid primary key default gen_random_uuid(), title text not null,
 day int not null check(day between 1 and 3), category text not null,
 position int default 0, audio_path text not null, cover_path text, created_at timestamptz default now());
create table favourites(user_id uuid default auth.uid() references auth.users on delete cascade,
 track_id uuid references tracks on delete cascade, primary key(user_id,track_id));
create table playlists(id uuid primary key default gen_random_uuid(),
 user_id uuid default auth.uid() references auth.users on delete cascade, name text not null, track_ids uuid[] default '{}');
alter table tracks enable row level security;
alter table favourites enable row level security;
alter table playlists enable row level security;
create policy r on tracks for select using(is_member());
create policy w on tracks for all using(is_admin()) with check(is_admin());
create policy own on favourites for all using(user_id=auth.uid() and is_member()) with check(user_id=auth.uid() and is_member());
create policy own on playlists for all using(user_id=auth.uid() and is_member()) with check(user_id=auth.uid() and is_member());

insert into storage.buckets(id,name,public) values('media','media',false);
create policy media_read on storage.objects for select using(bucket_id='media' and is_member());
create policy media_write on storage.objects for all using(bucket_id='media' and is_admin()) with check(bucket_id='media' and is_admin());
