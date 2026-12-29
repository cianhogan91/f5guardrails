# TaskPilot

An AI task planner for **work, business, and personal** to-dos — one installable app
that runs on **desktop and mobile** (PWA), with multiple users, AI-generated
step-by-step milestones, progress tracking, countdown timers, and a built-in bug
reporter.

## Features

- **Multi-user** — email/password accounts; each user has their own tasks. Tasks can be **assigned** to other users.
- **Three sections** — Work, Business, Personal. Group tasks into **packages** (e.g. Personal → _House_ → _Clean dishes_, _Food shop_, _Washing_, seeded on sign-up).
- **AI milestones** — Claude breaks a task into ordered, time-estimated steps. Each stage is a button you tick to advance the task's **percent complete**.
- **Chat / quick add** — type _"Prep Q3 deck, due Friday"_ or _"washing is half done"_ and the assistant creates or updates the task.
- **Countdown timers** — pick a task, start a timer, get notified when time's up. Timers are stored server-side so they survive reloads and sync across devices.
- **Today view** — what's due today, what's overdue, and which timers are running.
- **Report a bug** — a button on every page that notifies the developer (console + optional webhook).
- **Calendar sync (optional)** — on iPhone, sync tasks to **Apple Calendar** via the device permission (EventKit); everywhere, connect **Google Calendar** for **two-way sync** (due-dated tasks become events, calendar changes flow back). Both are opt-in in Settings.
- **Native iOS app** — the same codebase ships to the **App Store** via Capacitor (see below), not just the browser.
- **Drag & drop** — drag a task between packages, or onto a section in the sidebar, to re-file it.
- **Database + cache** — Postgres (via Prisma) for durable data; an in-process cache tracks live progress / the Today summary.

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · Prisma 6 + PostgreSQL · Claude (`@anthropic-ai/sdk`) · PWA (service worker + manifest) · **Capacitor** (native iOS / App Store wrapper with Apple Calendar + notifications).

## Setup

**Prerequisites:** Node 18+, PostgreSQL running locally.

```bash
npm install                 # installs deps and runs `prisma generate`

# 1. Configure environment — copy the example and fill it in:
cp .env.example .env
#   DATABASE_URL     postgres connection (use 127.0.0.1, not localhost, on macOS)
#   AUTH_SECRET      run: openssl rand -hex 32
#   ANTHROPIC_API_KEY  a real key from console.anthropic.com (AI features are optional)

# 2. Create the database + tables:
createdb taskpilot          # if it doesn't exist
npm run db:push             # applies the Prisma schema

# 3. Run it:
npm run dev                 # http://localhost:3002
```

> **AI key:** the app works fully without it (manual tasks, timers, progress). With a
> valid `ANTHROPIC_API_KEY`, the milestone suggestions and chat quick-add turn on.
> The key used by the Claude Code **subscription** is _not_ a usable API key — create
> one at console.anthropic.com.

## The review agent ("ground agent")

A separate Claude instance reviews your code changes before you commit:

```bash
npm run review              # reviews staged changes, else working tree vs HEAD
npm run review -- main      # reviews this branch vs origin/main
```

It reads the same `ANTHROPIC_API_KEY` and prints findings (correctness, security,
data-model issues) with concrete fixes.

## Deploy to Render

The repo includes a **Blueprint** (`render.yaml`) that provisions a Postgres database
and a Node web service, wired together.

1. Push the repo to GitHub (see below).
2. In Render: **New → Blueprint**, pick the repo, and apply. It creates `taskpilot-db`
   and the `taskpilot` web service. `DATABASE_URL` and `AUTH_SECRET` are set automatically;
   the build runs `prisma db push` so the schema is applied on every deploy.
3. In the service's **Environment** tab, set the secrets left as `sync: false`:
   - `ANTHROPIC_API_KEY` — a **public** key from console.anthropic.com. _Do not_ set
     `ANTHROPIC_BASE_URL` in production (the internal gateway isn't reachable from Render).
   - `DEVELOPER_EMAIL` / `BUG_WEBHOOK_URL` — optional, for bug reports.
   - `GOOGLE_*` — optional, for calendar sync (see below). `GOOGLE_REDIRECT_URI` must be
     `https://<your-service>.onrender.com/api/google/callback`.
4. Open `https://<your-service>.onrender.com` and register.

> The free Postgres plan and free web service are enough to try it; the free web service
> sleeps when idle and cold-starts on the next request.

## iOS app for the App Store (Capacitor)

The app is wrapped with **Capacitor**: the native iOS shell loads your deployed site
(so SSR, login, and the API all keep working) and adds **native Apple Calendar sync**
and native notifications. One codebase — no separate rewrite.

**Prerequisites (do these once on your Mac):**

1. **Deploy first.** The native app loads your hosted HTTPS URL. Deploy to Render
   (above) and note the URL.
2. **Full Xcode** from the Mac App Store (the Command Line Tools alone aren't enough):
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   sudo xcodebuild -license accept
   ```
3. **CocoaPods:** `brew install cocoapods` (or `sudo gem install cocoapods`).
4. **Apple Developer account** ($99/yr) — required to run on a real device and to
   publish. The app's bundle id is `ai.calyspo.taskpilot` (change it in
   `capacitor.config.ts` if you like).

**Build it:**

```bash
# Point the native shell at your deployed app, then scaffold the iOS project:
export CAP_SERVER_URL="https://<your-service>.onrender.com"
npx cap add ios          # creates the ios/ project (runs pod install)
npm run ios              # cap sync + open the project in Xcode
```

**In Xcode (one-time):**

- Select the **App** target → **Signing & Capabilities** → choose your Team.
- Add these keys to **Info** (Info.plist) so the calendar permission prompt has text:
  - `NSCalendarsFullAccessUsageDescription` — e.g. _"TaskPilot adds your due tasks to your calendar."_
  - `NSCalendarsWriteOnlyAccessUsageDescription` — same message.
- Press **Run** to try it on the simulator or your iPhone.

**Ship it:** Xcode → **Product → Archive** → **Distribute App** → **App Store Connect**
→ upload, then release via **TestFlight** (beta) or submit for review in App Store Connect.

> Whenever you change `CAP_SERVER_URL` or update plugins, re-run `npm run cap:sync`.
> Because the app loads your live site, day-to-day UI/content changes ship by
> redeploying the web app — no new App Store build needed.

## Apple Calendar on the phone

Inside the iOS app, **Settings → iPhone Calendar → Connect** asks for the system
calendar permission (EventKit) and then adds tasks with a due date to the device
calendar you pick — including any Google/iCloud/Exchange account already on the phone.
It's fully optional and off until you connect. (On the web, this card is hidden and
the Google option below is used instead.)

## Google Calendar sync

1. In the [Google Cloud Console](https://console.cloud.google.com): create a project,
   **enable the Google Calendar API**, and create an **OAuth 2.0 Client ID** of type
   _Web application_.
2. Add an **Authorized redirect URI**:
   - local: `http://localhost:3002/api/google/callback`
   - Render: `https://<your-service>.onrender.com/api/google/callback`
3. Put the client ID/secret and the matching redirect URI in your env
   (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`).
4. In the app: **Settings → Connect Google Calendar**, approve access, then **Sync now**.
   Afterwards, creating/editing a due-dated task pushes it to your calendar automatically,
   and **Sync now** pulls calendar changes back (incremental, via a sync token).

## Install as an app (PWA)

- **Desktop (Chrome/Edge):** open the site → install icon in the address bar.
- **iPhone/iPad:** the PWA needs **HTTPS**, so deploy to Render first (localhost won't
  install on iOS). Then in **Safari**, open `https://<your-service>.onrender.com`, tap the
  **Share** button → **Add to Home Screen**. Launch it from the home-screen icon for a
  full-screen, app-like experience.
- **Android:** open in Chrome → _Add to Home Screen_ / _Install app_.

> Note: on iOS, notifications when the app is **fully closed** require an installed
> PWA (iOS 16.4+) and web push. Timers/alerts fire reliably while the app is open or
> on desktop/Android. A native wrapper (Capacitor) can be added later for guaranteed
> background notifications — no rewrite, since this is one web codebase.

## Push to GitHub

The repo is git-ready (`.gitignore` excludes `.env`, `node_modules`, `.next`). To publish:

```bash
git add -A && git commit -m "Initial TaskPilot"
gh repo create taskpilot --private --source=. --push    # needs the gh CLI authenticated
# or add a remote manually:
#   git remote add origin git@github.com:<you>/taskpilot.git && git push -u origin main
```

## Project layout

```
prisma/schema.prisma      data model (User, Task, Milestone, TaskPackage, ChatMessage, BugReport, GoogleAccount)
src/lib/                  db, cache, auth (JWT cookie), ai (Claude), google (Calendar sync),
                          deviceCalendar (Apple/EventKit, native-only), notify, utils, api (client)
src/app/api/              route handlers (auth, tasks, milestones, timer, chat, bugs, today, users, packages, google/*)
src/app/(auth)/           login, register
src/app/(app)/            dashboard, sections/[section], tasks/[id], settings (behind auth middleware)
src/components/           AppShell, TaskCard, MilestoneList, CountdownTimer, ChatBox, CreateTaskDialog,
                          BugReportButton, DeviceCalendarCard (native-only), Providers, ui
scripts/review.mjs        local Claude code-review agent
render.yaml               Render Blueprint (Postgres + web service)
capacitor.config.ts       native iOS shell config (loads your deployed URL)
capacitor/www/            placeholder web dir for the native build
ios/                      generated by `npx cap add ios` (not committed until you run it)
```
