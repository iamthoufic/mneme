# Mneme

A revision planner for MBBS and NEET-PG. Every topic you study gets seven fixed revisions:

| D0 | D1 | D3 | D7 | D14 | D30 | D60 |
|----|----|----|----|-----|-----|-----|
| same day | next day | day 3 | day 7 | day 14 | day 30 | day 60 |

Miss one and it stays on your list as **overdue** until you do it. The later dates never move.
Study Otosclerosis on 22 Nov and it comes back on 23 Nov, 25 Nov, 29 Nov, 6 Dec, 22 Dec and 21 Jan.

Every topic has its own notes, and **Daily notes** gives you a page for every day.

## What it does

- **Today**: overdue first (most days late on top), then due today, then what you have already revised. One tick clears every due step for that topic, with Undo.
- **Fast entry**: type a topic and press Enter. Paste a list and each line becomes a topic. Start with `#path`, `#ent`, `#obg` to switch subject without touching the mouse. Backdate to yesterday if you forgot.
- **Topic page**: the 7-step ladder with real dates (tick or untick any step), notes, flashcards.
- **Calendar**: Day, Week and Month views of what is due, done and missed. Arrow keys or swipe to move, `T` for today, `D`/`W`/`M` to switch view. Export to Google Calendar (`.ics`).
- **Topics**: full history grouped by the day you studied, with search across titles and notes.
- **Progress**: topics studied, revisions done, topics that finished all 7, streak, a GitHub-style activity heatmap (1M / 3M / 6M / 1Y, by day or by week), how well you keep each step of the ladder, and progress per subject.
- **Flashcards**: optional active-recall cards per topic, scheduled with FSRS (the algorithm Anki uses).
- **Reminders**: daily notification when revisions are due.
- **Works offline**, installs to your home screen, and needs no account.
- **Google sign-in** (optional) backs up and syncs between phone and laptop.
- **AI helper** (optional): drafts flashcards and high-yield points with your own Gemini key, or with a small model that runs on your device.
- Keyboard: `N` add topics, `Ctrl/⌘ K` or `/` search, `G` then `T C O F D P S` to jump between pages, `?` for the full list. On phones: the + button, swipe in the calendar, and long-press the home-screen icon for Add / Calendar / Flashcards.

## Run it locally

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # scheduler tests
npm run build      # production build in dist/
```

Without any configuration Mneme runs in local mode: data lives in the browser's IndexedDB on that device.

## Deploy on Vercel

1. In Vercel, **Add New → Project → Import** this GitHub repo. The framework is detected as Vite; `vercel.json` already sets the build and SPA routing.
2. Deploy. The site works immediately in local mode.
3. To turn on Google sign-in, follow the next section and then add the four `VITE_FIREBASE_*` variables under **Project → Settings → Environment Variables**, and redeploy.

## Turn on Google sign-in and sync (Firebase, free tier)

1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**.
3. **Authentication → Settings → Authorized domains → Add domain**: your Vercel domain (for example `mneme-xyz.vercel.app`). `localhost` is there by default.
4. **Build → Firestore Database → Create database** (production mode, a region near you such as `asia-south1`).
5. **Firestore → Rules**: paste the contents of [`firestore.rules`](firestore.rules) and publish. Each user can only read and write their own data.
6. **Project settings → General → Your apps → Web (`</>`)**: register an app and copy `apiKey`, `authDomain`, `projectId`, `appId` into `.env.local` (copy from `.env.example`) and into Vercel's environment variables.

The Firebase web config is not a secret; access is enforced by the Firestore rules.

### How sync works

IndexedDB (via Dexie) is always the source of truth, so the app is instant and fully usable offline.
Every change is marked dirty; when you are signed in and online, dirty records are pushed to
`users/{uid}/…` in Firestore, and changes from your other devices stream back in. Conflicts are
last-write-wins per record, except revision ticks, which are merged: a tick made on any device is
never lost. Topics you created before signing in are uploaded on first sign-in.

## AI: your questions answered

**Can I use my existing ChatGPT / Claude / Gemini subscription inside this app?**
No. Consumer subscriptions (ChatGPT Plus, Claude Pro, Google AI Pro / AI Plus, including the free student offer) only work inside those companies' own apps. None of them give you an API key that another website can use. Apps like this one need an **API key**, which is billed separately.

**What about the Gemini student plan?**
Same answer: it upgrades the Gemini app, not the API. But you don't need it. **Google AI Studio** gives anyone a free Gemini API key with a free daily quota, which is plenty for drafting flashcards:

1. Open [aistudio.google.com](https://aistudio.google.com) and sign in with your Google account.
2. **Get API key → Create API key**.
3. In Mneme: **Settings → AI helper → Gemini (your key)**, paste it, press **Check key**, pick a model (Flash models are fast and have the most generous free tier).

The key is stored only in that browser and sent only to Google. Don't put a personal key in Vercel environment variables: anything prefixed `VITE_` ends up in the public JavaScript.

**Free-tier caveat**: on the free tier Google may use your prompts to improve its products. Don't paste anything private.

**Can a small open model do this instead?**
Yes. **Settings → AI helper → On-device model** runs an open-weight model inside the browser with [WebLLM](https://github.com/mlc-ai/web-llm) (WebGPU). After a one-time download it works offline and nothing leaves the device. Offered models:

| Model | Download | Notes |
|---|---|---|
| Qwen 2.5 1.5B Instruct | ≈1.6 GB | Best of the three for cards |
| Gemma 3 1B | ≈0.7 GB | Smallest that is still useful |
| Qwen 2.5 0.5B Instruct | ≈0.9 GB | Fastest, weakest |

Needs recent Chrome or Edge on desktop or Android. Small models make more mistakes than Gemini; every AI card is shown for review before it is added.

## Why not fork Anki, AnkiDroid or Nibomo?

They are flashcard apps: their unit is a card and their scheduler (SM-2 or FSRS) moves every review date based on how well you answered. Mneme's unit is a **topic** on a **fixed** D0–D60 ladder that never moves, which is how most MBBS and NEET-PG students actually plan revision. Forking a card app would mean fighting its data model. Instead Mneme borrows the best open-source parts:

- [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) (MIT), the FSRS implementation from the same group behind Anki's FSRS, for the optional flashcards.
- [Dexie](https://dexie.org) (Apache-2.0) for the offline database.
- [WebLLM](https://github.com/mlc-ai/web-llm) (Apache-2.0) for on-device AI.
- [Workbox](https://developer.chrome.com/docs/workbox) via `vite-plugin-pwa` for offline caching.
- [Lucide](https://lucide.dev) icons. Type is Helvetica where the device has it (Apple), with [Arimo](https://fonts.google.com/specimen/Arimo), an open font with Helvetica's metrics, bundled for everyone else so it works offline.

## Android and iOS

Today: open the site in Chrome on Android → menu → **Install app**. It gets its own icon, opens full screen, and works offline.

Later: wrap the same code with [Capacitor](https://capacitorjs.com) to publish on the Play Store and App Store, with native scheduled notifications. Nothing in the app needs rewriting for that.

## Notifications: what to expect

- While the app is open or opened, you get the reminder at your chosen time.
- On Android, an installed Mneme can also remind you with the app closed (Chrome's Periodic Background Sync). Chrome decides the exact timing.
- For a guaranteed alarm, use **Export to Google Calendar (.ics)**; re-export after adding topics.
- Exact push at a fixed time with the app closed needs a server (Firebase Cloud Messaging plus a daily cron). That is on the roadmap.

## Project structure

```
src/
  lib/
    schedule.ts     the D0–D60 ladder (pure, tested)
    dates.ts        local calendar-day maths
    db.ts           Dexie schema
    repo.ts         every write (stamps records for sync), FSRS cards
    sync.ts         Google sign-in + Firestore sync
    ai.ts           Gemini and WebLLM
    tasks.ts        reminders, .ics export, backup
    device.ts       phone / tablet / laptop detection
    stats.ts        analytics
  pages/            Today, Calendar, Topics, TopicPage, Review, Notula, Stats, Settings
  components/       Composer (quick add), TopicRow, shared UI
  sw.ts             service worker (offline + background reminder)
```

## Versions

- `v1` branch / `v1.0.0` tag: the first MVP, kept as it was.
- `main`: the current version (redesign with calendar views, shortcuts, bento settings, new progress page).

## Google sign-in: cost and the 100-user limit

Google sign-in through Firebase only asks for name, email and profile photo. Those are non-sensitive scopes, so the OAuth consent screen can be set to **In production** without Google verification, with no user cap and no cost. The 100-test-user limit applies only while the consent screen is left in **Testing** mode. Firebase Authentication with Google is free, and Firestore's free tier (50k reads and 20k writes per day, 1 GB) easily covers a few hundred students.

## Roadmap

- MCP connector so Claude, ChatGPT and other assistants can read your due list and add topics or flashcards (needs cloud sync first)
- Push reminders at an exact time (FCM + Vercel cron)
- Capacitor builds for Play Store / App Store
- Import topics from a syllabus PDF with AI
- Subject-wise exam countdowns
- Rich text and images in notes
