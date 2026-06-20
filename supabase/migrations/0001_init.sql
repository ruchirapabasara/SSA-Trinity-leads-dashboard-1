-- =====================================================================
-- WhatsApp Leads Dashboard — initial schema
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query).
-- =====================================================================

-- ---------- Tables ---------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text,
  role        text not null default 'agent'
              check (role in ('admin', 'manager', 'agent')),
  created_at  timestamptz not null default now()
);

create table if not exists public.projects (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  description text,
  created_by  uuid references public.profiles (id),
  created_at  timestamptz not null default now()
);

create table if not exists public.project_members (
  project_id  uuid references public.projects (id) on delete cascade,
  user_id     uuid references public.profiles (id) on delete cascade,
  primary key (project_id, user_id)
);

create table if not exists public.leads (
  id                 uuid primary key default gen_random_uuid(),
  -- imported fields
  account_name       text,
  whatsapp_number    text,
  chat_id            text,
  chat_start_date    text,
  chat_start_time    text,
  first_text_message text,
  last_text_message  text,
  exported_at        timestamptz,
  -- sales-tracking fields (editable)
  visit_day          date,
  reminder_date      date,
  special_note       text,
  note_date          date,
  buying_potential   int not null default 0
                     check (buying_potential between 0 and 5),
  in_future_database boolean not null default false,
  status             text not null default 'new'
                     check (status in ('new','contacted','visited','closed')),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- Index for fast lookup by number (used by optional "merge" import mode).
-- NOT unique: importing several files into a project appends new leads by
-- default, so the same number may legitimately appear more than once.
create index if not exists leads_whatsapp_number_idx
  on public.leads (whatsapp_number);

create table if not exists public.lead_projects (
  lead_id     uuid references public.leads (id) on delete cascade,
  project_id  uuid references public.projects (id) on delete cascade,
  primary key (lead_id, project_id)
);

-- ---------- updated_at trigger --------------------------------------

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists leads_set_updated_at on public.leads;
create trigger leads_set_updated_at
  before update on public.leads
  for each row execute function public.set_updated_at();

-- ---------- Auto-create a profile for every new auth user -----------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.email),
    coalesce(new.raw_user_meta_data->>'role', 'agent')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- Role helper functions (used by RLS) ---------------------

-- Note: named current_user_role() to avoid clashing with SQL CURRENT_USER.
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_user_role() = 'admin';
$$;

create or replace function public.is_manager_or_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.current_user_role() in ('admin', 'manager');
$$;

create or replace function public.is_member_of(p_project_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_manager_or_admin()
      or exists (
        select 1 from public.project_members m
        where m.project_id = p_project_id and m.user_id = auth.uid()
      );
$$;

-- True if the current user may see this lead (in any project they belong to,
-- or they are a manager/admin).
create or replace function public.can_access_lead(p_lead_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_manager_or_admin()
      or exists (
        select 1
        from public.lead_projects lp
        join public.project_members m on m.project_id = lp.project_id
        where lp.lead_id = p_lead_id and m.user_id = auth.uid()
      );
$$;

-- =====================================================================
-- Row Level Security
-- =====================================================================

alter table public.profiles        enable row level security;
alter table public.projects        enable row level security;
alter table public.project_members enable row level security;
alter table public.leads           enable row level security;
alter table public.lead_projects   enable row level security;

-- ---- profiles ----
-- Everyone authenticated can read profiles (needed to show names/roles).
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
  for select to authenticated using (true);

-- A user can update their own profile name; admins can update anyone (incl. role).
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- ---- projects ----
drop policy if exists projects_select on public.projects;
create policy projects_select on public.projects
  for select to authenticated
  using (public.is_member_of(id));

drop policy if exists projects_insert on public.projects;
create policy projects_insert on public.projects
  for insert to authenticated
  with check (public.is_manager_or_admin());

drop policy if exists projects_update on public.projects;
create policy projects_update on public.projects
  for update to authenticated
  using (public.is_manager_or_admin())
  with check (public.is_manager_or_admin());

drop policy if exists projects_delete on public.projects;
create policy projects_delete on public.projects
  for delete to authenticated
  using (public.is_admin());

-- ---- project_members ----
drop policy if exists pm_select on public.project_members;
create policy pm_select on public.project_members
  for select to authenticated
  using (public.is_manager_or_admin() or user_id = auth.uid());

drop policy if exists pm_write on public.project_members;
create policy pm_write on public.project_members
  for all to authenticated
  using (public.is_manager_or_admin())
  with check (public.is_manager_or_admin());

-- ---- leads ----
drop policy if exists leads_select on public.leads;
create policy leads_select on public.leads
  for select to authenticated
  using (public.can_access_lead(id));

drop policy if exists leads_insert on public.leads;
create policy leads_insert on public.leads
  for insert to authenticated
  with check (public.is_manager_or_admin());

drop policy if exists leads_update on public.leads;
create policy leads_update on public.leads
  for update to authenticated
  using (public.can_access_lead(id))
  with check (public.can_access_lead(id));

drop policy if exists leads_delete on public.leads;
create policy leads_delete on public.leads
  for delete to authenticated
  using (public.is_admin());

-- ---- lead_projects ----
drop policy if exists lp_select on public.lead_projects;
create policy lp_select on public.lead_projects
  for select to authenticated
  using (public.is_member_of(project_id));

drop policy if exists lp_write on public.lead_projects;
create policy lp_write on public.lead_projects
  for all to authenticated
  using (public.is_manager_or_admin())
  with check (public.is_manager_or_admin());

-- =====================================================================
-- After running this, create your first user in Authentication → Users,
-- then promote them to admin:
--   update public.profiles set role = 'admin' where id =
--     (select id from auth.users where email = 'you@example.com');
-- =====================================================================
