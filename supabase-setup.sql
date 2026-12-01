create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

create or replace function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists create_profile_after_signup on auth.users;
create trigger create_profile_after_signup
  after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

insert into public.profiles (id)
select id from auth.users
on conflict (id) do nothing;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  content text not null check (char_length(btrim(content)) between 1 and 5000),
  image_path text,
  pdf_path text,
  youtube_url text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.resources enable row level security;
revoke all on public.resources from anon, authenticated;
grant select on public.resources to anon, authenticated;
grant insert, update on public.resources to authenticated;

drop policy if exists "Anyone can view published resources" on public.resources;
create policy "Anyone can view published resources"
  on public.resources
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Admins can add resources" on public.resources;
create policy "Admins can add resources"
  on public.resources
  for insert
  to authenticated
  with check (public.is_admin());

drop policy if exists "Admins can edit resources" on public.resources;
create policy "Admins can edit resources"
  on public.resources
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'public-resources',
  'public-resources',
  true,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Anyone can view public resource files" on storage.objects;
create policy "Anyone can view public resource files"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'public-resources');

drop policy if exists "Admins can upload public resource files" on storage.objects;
create policy "Admins can upload public resource files"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'public-resources' and public.is_admin());

drop policy if exists "Admins can replace public resource files" on storage.objects;
create policy "Admins can replace public resource files"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'public-resources' and public.is_admin())
  with check (bucket_id = 'public-resources' and public.is_admin());

drop policy if exists "Admins can remove public resource files" on storage.objects;
create policy "Admins can remove public resource files"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'public-resources' and public.is_admin());

-- After registering the administrator account, replace the email and run:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'admin@example.com');
