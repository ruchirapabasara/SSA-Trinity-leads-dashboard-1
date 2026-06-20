-- =====================================================================
-- WhatsApp Leads Dashboard — notifications + web push
-- Run this AFTER 0001_init.sql, in the Supabase SQL Editor.
-- =====================================================================

-- ---------- In-app notification center ------------------------------

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  title       text not null,
  body        text,
  url         text,
  kind        text not null default 'info'
              check (kind in ('info','import','lead_update','reminder','visit')),
  lead_id     uuid references public.leads (id) on delete set null,
  read        boolean not null default false,
  -- Stops the daily cron from inserting the same reminder/visit twice.
  dedup_key   text unique,
  created_at  timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

-- ---------- Web push subscriptions (one row per browser/device) -----

create table if not exists public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  created_at  timestamptz not null default now()
);

create index if not exists push_subscriptions_user_idx
  on public.push_subscriptions (user_id);

-- =====================================================================
-- Row Level Security
-- Inserts for notifications happen server-side with the service-role key
-- (bypasses RLS); users may only read/update their own rows.
-- =====================================================================

alter table public.notifications      enable row level security;
alter table public.push_subscriptions enable row level security;

-- ---- notifications ----
drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = auth.uid());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ---- push_subscriptions (user manages their own devices) ----
drop policy if exists push_select_own on public.push_subscriptions;
create policy push_select_own on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());

drop policy if exists push_insert_own on public.push_subscriptions;
create policy push_insert_own on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists push_update_own on public.push_subscriptions;
create policy push_update_own on public.push_subscriptions
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists push_delete_own on public.push_subscriptions;
create policy push_delete_own on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

-- ---- realtime: let clients subscribe to their own notifications ----
do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception
  when duplicate_object then null;  -- already added
  when undefined_object then null;  -- publication missing (rare)
end $$;
