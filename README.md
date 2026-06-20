# WhatsApp Leads Dashboard — Real Estate

A multi-user dashboard for managing WhatsApp leads. Import WhatsApp chat exports
(CSV / JSON / XLSX), organise leads into projects, track each lead's sales status,
and export filtered lists back out.

## Features

- **Import** CSV, JSON, or XLSX WhatsApp exports into one or more **projects**.
  - _Add as new leads_ (default) — every import appends, so importing several
    files into the same project just keeps adding leads.
  - _Update existing_ — optionally match by WhatsApp number and update instead.
- **Leads list** with a horizontally scrolling table showing **every** field of
  each lead. Filter by project, future-DB, due reminders, or status; search by
  name/number.
- **Individual lead page** to edit: customer visit day, reminder date, special
  note, a date field, a **1–5 buying-potential slider**, status, future-database
  flag, and project membership.
- **Password reset** — click "Forgot password?" on the login page. Supabase sends a
  reset link (valid 1 hour); follow it to set a new password.
- **Reminders** highlight due/overdue leads in the list and show a "due" count.
- **Export** the current filtered list to CSV, XLSX, or JSON.
- **Import conflict handling** — before committing, the importer shows
  "X new, Y already in the project" and lets you choose **Overwrite existing**,
  **Skip existing**, or **Add all as new**.
- **Notifications** — in-app toasts + a bell with unread count, plus **web push**
  to desktop/mobile/tablet (works when the app is closed). Triggers:
  - a reminder is due, a customer visit is scheduled today (daily cron),
  - new leads are imported,
  - a lead you can see is updated / its status changes.
- **Role-based access** (enforced by Supabase Row Level Security):
  | Role | Leads | Projects | Users | Import/Export | Delete |
  |---|---|---|---|---|---|
  | **Admin** | all | create/delete | create + set any role | yes | yes |
  | **Manager** | all | create | create agents, assign to projects | yes | no |
  | **Agent** | only assigned projects | — | — | export only | no |

## Branding

The app is branded **SSA Trinity**. To use your own logo, replace
[`public/logo.png`](public/logo.png) (square works best) — it appears on the
login page and in the header. To update the installable-app / push icons too,
replace `public/icons/icon-192.png`, `public/icons/icon-512.png`, and
`public/apple-touch-icon.png` with your artwork at those sizes.

## User activity log

Admins and managers can open **Users → (click a user)** to see that person's:
last login, total logins, number of projects, leads touched; a timeline of their
actions (logins, lead edits, imports, exports, project creation); and each of
their projects with key stats (lead count, by status, due reminders, future-DB).

## Tech stack

Next.js 15 (App Router) · Supabase (Postgres + Auth + RLS) · Tailwind CSS.
Deploys to Vercel.

---

## 1. Prerequisites

- **Node.js 18.18+** (or 20+). Download: https://nodejs.org → install the LTS
  build, then reopen your terminal.
- A free **Supabase** account: https://supabase.com
- A free **Vercel** account (for deployment): https://vercel.com

## 2. Set up Supabase

1. Create a new project at https://supabase.com/dashboard.
2. Open **SQL Editor → New query**, paste the contents of
   [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql), and
   **Run**. This creates all tables, security policies, and triggers.
   Then run, the same way and in order:
   [`0002_notifications.sql`](supabase/migrations/0002_notifications.sql)
   (notifications + web push),
   [`0003_notification_settings.sql`](supabase/migrations/0003_notification_settings.sql)
   (per-user notification timing), and
   [`0004_activity_log.sql`](supabase/migrations/0004_activity_log.sql)
   (user activity log).
3. Go to **Authentication → Users → Add user**, create your own login
   (email + password). Tick "Auto confirm".
4. Make yourself an admin — back in **SQL Editor**, run:
   ```sql
   update public.profiles set role = 'admin'
   where id = (select id from auth.users where email = 'you@example.com');
   ```
5. Copy your keys from **Project Settings → API**:
   - Project URL
   - `anon` public key
   - `service_role` key (secret)

## 3. Run locally

```bash
npm install
cp .env.local.example .env.local   # then edit .env.local with your keys
npm run dev
```

`.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Web push — generate with:  npx web-push generate-vapid-keys
NEXT_PUBLIC_VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
VAPID_SUBJECT=mailto:you@example.com

# Protects the daily reminder cron (any long random string)
CRON_SECRET=...
```

Open http://localhost:3000, sign in, create a project, then import your export
file. Click the 🔔 bell → **Enable device push notifications** to turn on push.

## 4. Deploy to Vercel

1. Push this folder to a GitHub repo.
2. In Vercel: **Add New → Project → Import** the repo.
3. Add **all** the environment variables (same as `.env.local`, including the
   VAPID keys and `CRON_SECRET`) under **Settings → Environment Variables**.
4. Deploy. Vercel installs Node and builds automatically.
5. The reminder/visit job is configured in [`vercel.json`](vercel.json) to run
   **hourly**. Vercel detects it on deploy and sends the `CRON_SECRET`
   automatically — no extra setup.

### Notification timing (per user)

Each user has a **Settings** page (top nav) to control, per section:

- **Reminders** and **Customer visits** — on/off, how many **days before** to
  notify (0–14), and the **time of day** to receive them, all in their chosen
  **timezone**.
- **Imports** and **Lead updates** — on/off (these are sent instantly).

The hourly cron checks each user's local time and only sends when their chosen
hour matches.

> **Vercel plan note:** arbitrary "time of day" needs the **hourly** cron, which
> requires a **Vercel Pro** plan. On the **Hobby** plan crons run only once per
> day, so reminders will fire at that single hour regardless of the chosen time
> (the "days before" setting still works). To stay on Hobby, change the schedule
> in `vercel.json` to e.g. `"0 3 * * *"`.

### Push & PWA notes

- **Web push** works on desktop Chrome/Edge/Firefox and Android out of the box.
- On **iPhone/iPad** push only works after the user opens the site in Safari and
  taps **Share → Add to Home Screen** (Apple requirement). The manifest and icons
  for this are already included.
- Each user enables push per-device from the 🔔 bell menu.

## Data model

| Table | Purpose |
|---|---|
| `profiles` | one per auth user; holds `role` |
| `projects` | real-estate projects/campaigns |
| `project_members` | which users can access which project |
| `leads` | imported WhatsApp data + sales-tracking fields |
| `lead_projects` | many-to-many link (a lead can be in several projects) |

## Import field mapping

The parser maps these export headers (case/spacing-insensitive) to lead fields:
`accountName, whatsappNumber, chatId, chatStartDate, chatStartTime,
firstTextMessage, lastTextMessage, exportedAt`. Unknown columns are ignored; rows
with neither a name nor a number are skipped.
