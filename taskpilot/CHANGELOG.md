# TaskPilot — Changelog & User Guide

An AI task planner for **work, business, and your own categories** — one installable app
(PWA) that runs on iPhone, Android, and desktop, with **shared household workspaces** so
more than one person can manage the same tasks from separate logins.

- **Stack:** Next.js 16 · React 19 · TypeScript · Tailwind v4 · Prisma 6 + PostgreSQL ·
  Claude (`@anthropic-ai/sdk`) · PWA · Capacitor (optional native iOS).
- **Run/deploy:** see `README.md` (local setup, Render deploy, Google Calendar, App Store).

---

## How to use the app

### 1. Sign in
Register with a name, email, and password. Each new account starts in its **own
workspace** with two built-in categories: **Work** and **Business**.

### 2. Categories (the sidebar)
- **Work** and **Business** are there by default.
- Tap **+ New category** to make your own (e.g. *Housework*, *Fitness*, *Renovation*).
- On a category page you can **rename** (✎) or **delete** (🗑) it. Deleting moves its
  tasks to another category — nothing is lost.
- **Generate with AI** — on any category, tap it to have Claude suggest a practical
  starter set of tasks from the category name (e.g. *Housework* → dishes, laundry,
  vacuum, bins…). Nothing is added until you tap it.

### 3. Adding & tracking tasks
- **+ New task** — title, category, due date, estimate, who it's assigned to, and an
  option to auto-generate step-by-step **milestones** with AI.
- **Quick add with AI** (the chat box on Today) — type things like *"Prep Q3 deck, due
  Friday"* or *"washing is half done"*; it creates or updates the right task and files it
  in the best-matching category automatically.
- Open a task to: tick **milestones** (each one advances the **percent complete**), set
  **priority**, **due date**, **assignee**, **estimate**, start a **countdown timer**
  (get notified when time's up), or mark it done / delete it.
- **Drag a task card onto a category** in the sidebar to move it there.

### 4. Today dashboard
The home screen shows what's **due today**, what's **overdue**, **running timers**, and
completion stats — for the whole workspace.

### 5. Share with your household (separate logins, one board)
In **Settings → Household**:
- Copy your **Share code** and give it to the other person.
- They register their own account, open **Settings → Household**, enter your code, and
  tap **Join** — now you **both see and edit the same categories and tasks**, and can
  assign tasks to each other.
- Each device auto-refreshes (~15s, and instantly on focus) so you stay in sync.
- **Leave household** drops you back into your own private space; shared tasks stay with
  the household.
- Works across devices **once the app is hosted** (e.g. Render) — on `localhost` only
  your own machine can reach it.

### 6. Calendars (optional)
- **Google Calendar** (any device): **Settings → Connect Google Calendar** for two-way
  sync — due-dated tasks become events, and calendar changes flow back.
- **Apple Calendar** (native iOS app only): **Settings → iPhone Calendar** uses the
  device permission (EventKit) to add tasks to your phone's calendar.

### 7. Report a bug
Every page has a bug-report button that notifies the developer (console + optional
`BUG_WEBHOOK_URL`).

### 8. Install as an app
- **iPhone:** open the hosted URL in **Safari → Share → Add to Home Screen**.
- **Android:** open in **Chrome → Install app**.
- **Desktop:** install icon in the Chrome/Edge address bar.
- Native **App Store** build is also possible via Capacitor — see `README.md`.

---

## Changelog

### 2026-12-30 — Shared household workspaces
- Replaced per-user ownership with a **Workspace** model that multiple accounts join.
- **Settings → Household:** share code, member list, join by code, rename, leave.
- Everyone in a workspace sees and edits the same categories and tasks; tasks can be
  assigned to any member.
- Added **live refresh** (polling + refetch on focus) so separate devices stay in sync.
- Existing data migrated into per-user workspaces (two-stage, no data loss).

### 2026-12-30 — User-managed categories (replaced fixed sections)
- Replaced the fixed **Work / Business / Personal** sections with **user-created
  categories**: Work and Business are built-in; create, rename, and delete your own.
- Added **Generate with AI** — Claude creates a starter set of tasks for a category from
  its name.
- AI quick-add now files tasks into the best-matching category by meaning.
- Removed the separate "packages" concept (a category is the grouping now).
- Migrated all existing sections/packages into categories (no data loss).

### 2026-12-29 — Installable PWA polish
- Real PNG app icons (`apple-touch-icon`, 192/512, maskable) generated from the logo.
- iOS/Android web-app metadata, safe-area handling for full-screen launch.
- Fixed middleware so static assets (icons, manifest, service worker) serve publicly
  while every page stays auth-gated.

### 2026-12-29 — iOS App Store wrapper (Capacitor)
- Capacitor config to wrap the web app as a native iOS app loading the hosted URL.
- Native **Apple Calendar** (EventKit) sync, available in the iOS app.

### 2026-12-29 — Google Calendar two-way sync
- Opt-in OAuth connect in Settings; due-dated tasks push to Google Calendar, and
  calendar changes pull back (incremental sync).

### 2026-12-29 — Hosting & integrations
- Render deploy blueprint (`render.yaml`): Postgres + web service.
- AI auto-grouping and drag-and-drop to re-file tasks.

### 2026-12-29 — Initial build
- Multi-user AI task planner: milestones, per-stage progress %, countdown timers,
  natural-language chat quick-add, Today dashboard, bug reporter.
- Auth (JWT cookie), Prisma 6 + PostgreSQL, in-process cache, PWA shell.
- Local "ground agent" code-review script (`npm run review`).
