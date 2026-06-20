-- =====================================================================
-- WhatsApp Leads Dashboard — per-user notification settings
-- Run AFTER 0002_notifications.sql, in the Supabase SQL Editor.
-- =====================================================================

create table if not exists public.notification_settings (
  user_id              uuid primary key references public.profiles (id) on delete cascade,
  timezone             text not null default 'Asia/Colombo',

  -- Reminders (date-based, delivered by the hourly cron)
  reminder_enabled     boolean not null default true,
  reminder_lead_days   int not null default 0 check (reminder_lead_days between 0 and 30),
  reminder_hour        int not null default 8 check (reminder_hour between 0 and 23),

  -- Customer visits (date-based, delivered by the hourly cron)
  visit_enabled        boolean not null default true,
  visit_lead_days      int not null default 0 check (visit_lead_days between 0 and 30),
  visit_hour           int not null default 8 check (visit_hour between 0 and 23),

  -- Event-based (delivered instantly)
  import_enabled       boolean not null default true,
  lead_update_enabled  boolean not null default true,

  updated_at           timestamptz not null default now()
);

-- keep updated_at fresh (reuses the function from 0001)
drop trigger if exists notification_settings_set_updated_at on public.notification_settings;
create trigger notification_settings_set_updated_at
  before update on public.notification_settings
  for each row execute function public.set_updated_at();

-- Auto-create a settings row for every new profile.
create or replace function public.handle_new_profile_settings()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notification_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_profile_created_settings on public.profiles;
create trigger on_profile_created_settings
  after insert on public.profiles
  for each row execute function public.handle_new_profile_settings();

-- Backfill settings rows for users who already exist.
insert into public.notification_settings (user_id)
select id from public.profiles
on conflict (user_id) do nothing;

-- =====================================================================
-- RLS — each user reads and writes only their own settings row.
-- The cron reads all rows via the service-role key (bypasses RLS).
-- =====================================================================

alter table public.notification_settings enable row level security;

drop policy if exists ns_select_own on public.notification_settings;
create policy ns_select_own on public.notification_settings
  for select to authenticated using (user_id = auth.uid());

drop policy if exists ns_insert_own on public.notification_settings;
create policy ns_insert_own on public.notification_settings
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists ns_update_own on public.notification_settings;
create policy ns_update_own on public.notification_settings
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
