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
grant insert, update, delete on public.resources to authenticated;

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

drop policy if exists "Admins can delete resources" on public.resources;
create policy "Admins can delete resources"
  on public.resources
  for delete
  to authenticated
  using (public.is_admin());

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

create table if not exists public.site_visitor_counter (
  singleton boolean primary key default true check (singleton),
  total_visitors bigint not null default 0 check (total_visitors >= 0)
);

insert into public.site_visitor_counter (singleton, total_visitors)
values (true, 0)
on conflict (singleton) do nothing;

create table if not exists public.site_visitors (
  visitor_id uuid primary key,
  visitor_number bigint not null unique check (visitor_number > 0),
  first_seen_at timestamptz not null default now()
);

alter table public.site_visitor_counter enable row level security;
alter table public.site_visitors enable row level security;
revoke all on public.site_visitor_counter, public.site_visitors from public, anon, authenticated;

create or replace function public.register_site_visitor(p_visitor_id uuid)
returns table(visitor_number bigint, total_visitors bigint)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total_visitors bigint;
  v_visitor_number bigint;
begin
  if p_visitor_id is null then
    raise exception 'Visitor ID is required';
  end if;

  select counter.total_visitors
  into v_total_visitors
  from public.site_visitor_counter as counter
  where counter.singleton = true
  for update;

  if v_total_visitors is null then
    raise exception 'Visitor counter is not initialized';
  end if;

  select visitors.visitor_number
  into v_visitor_number
  from public.site_visitors as visitors
  where visitors.visitor_id = p_visitor_id;

  if v_visitor_number is null then
    v_total_visitors := v_total_visitors + 1;
    v_visitor_number := v_total_visitors;

    insert into public.site_visitors (visitor_id, visitor_number)
    values (p_visitor_id, v_visitor_number);

    update public.site_visitor_counter
    set total_visitors = v_total_visitors
    where singleton = true;
  end if;

  return query
  select v_visitor_number, v_total_visitors;
end;
$$;

revoke all on function public.register_site_visitor(uuid) from public, anon, authenticated;
grant execute on function public.register_site_visitor(uuid) to anon, authenticated;

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  visitor_name text not null check (char_length(btrim(visitor_name)) between 1 and 100),
  contact_phone text not null check (char_length(btrim(contact_phone)) between 7 and 25),
  requested_at timestamp without time zone not null,
  scheduled_at timestamp without time zone,
  suggested_at timestamp without time zone,
  status text not null default 'pending' check (status in ('pending', 'suggested', 'confirmed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.appointments
  add column if not exists scheduled_at timestamp without time zone,
  add column if not exists suggested_at timestamp without time zone;

alter table public.appointments
  drop constraint if exists appointments_status_check;
alter table public.appointments
  add constraint appointments_status_check
  check (status in ('pending', 'suggested', 'confirmed', 'cancelled'));

create index if not exists appointments_user_id_requested_at_idx
  on public.appointments (user_id, requested_at desc);
create index if not exists appointments_requested_at_idx
  on public.appointments (requested_at desc);
create unique index if not exists appointments_scheduled_at_confirmed_idx
  on public.appointments (scheduled_at)
  where status = 'confirmed' and scheduled_at is not null;

alter table public.appointments enable row level security;
revoke all on public.appointments from public, anon, authenticated;
grant select, insert on public.appointments to authenticated;
grant update (status, scheduled_at, suggested_at) on public.appointments to authenticated;

drop policy if exists "Users can read their own appointments and admins can read all" on public.appointments;
create policy "Users can read their own appointments and admins can read all"
  on public.appointments
  for select
  to authenticated
  using ((select auth.uid()) = user_id or public.is_admin());

drop policy if exists "Users can request appointments for themselves" on public.appointments;
create policy "Users can request appointments for themselves"
  on public.appointments
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
    and requested_at > (now() at time zone 'America/Mexico_City')
  );

drop policy if exists "Admins can update appointment status" on public.appointments;
create policy "Admins can update appointment status"
  on public.appointments
  for update
  to authenticated
  using (public.is_admin())
  with check (public.is_admin());

create or replace function public.accept_appointment_suggestion(p_appointment_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_suggested_at timestamp without time zone;
  v_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Inicia sesión para aceptar la sugerencia.';
  end if;

  select appointment.user_id, appointment.suggested_at, appointment.status
  into v_user_id, v_suggested_at, v_status
  from public.appointments as appointment
  where appointment.id = p_appointment_id
  for update;

  if not found or v_user_id <> (select auth.uid()) or v_status <> 'suggested' or v_suggested_at is null then
    raise exception 'La sugerencia ya no está disponible.';
  end if;
  if v_suggested_at <= (now() at time zone 'America/Mexico_City') then
    raise exception 'El horario sugerido ya pasó.';
  end if;
  if exists (
    select 1
    from public.appointments as appointment
    where appointment.status = 'confirmed'
      and appointment.id <> p_appointment_id
      and coalesce(appointment.scheduled_at, appointment.requested_at) = v_suggested_at
  ) then
    raise exception 'Ese horario ya no está disponible. Solicita otra sugerencia.';
  end if;

  update public.appointments
  set status = 'confirmed',
      scheduled_at = v_suggested_at,
      suggested_at = null
  where id = p_appointment_id;

  return true;
end;
$$;

revoke all on function public.accept_appointment_suggestion(uuid) from public, anon;
grant execute on function public.accept_appointment_suggestion(uuid) to authenticated;

-- After registering the administrator account, replace the email and run:
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'admin@example.com');
