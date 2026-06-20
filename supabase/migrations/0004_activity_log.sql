-- =====================================================================
-- WhatsApp Leads Dashboard — user activity log
-- Run AFTER 0003_notification_settings.sql, in the Supabase SQL Editor.
-- =====================================================================

create table if not exists public.activity_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  action      text not null,   -- 'login' | 'lead_create' | 'lead_update' |
                                -- 'import' | 'export' | 'project_create' | ...
  detail      text,
  lead_id     uuid references public.leads (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index if not exists activity_log_user_idx
  on public.activity_log (user_id, created_at desc);

-- =====================================================================
-- RLS — a user may log their own actions and read their own history;
-- managers and admins may read everyone's. Server actions insert via the
-- service-role key (bypasses RLS).
-- =====================================================================

alter table public.activity_log enable row level security;

drop policy if exists activity_insert_own on public.activity_log;
create policy activity_insert_own on public.activity_log
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists activity_select on public.activity_log;
create policy activity_select on public.activity_log
  for select to authenticated
  using (user_id = auth.uid() or public.is_manager_or_admin());
