<h1 align="center">Mneme</h1>

<p align="center">
  <strong>A revision planner for MBBS and NEET-PG.</strong><br>
  Every topic you study comes back on a fixed ladder of seven revisions. Nothing slips, nothing reshuffles.
</p>

<p align="center">
  <a href="https://mneme-notes.vercel.app"><strong>Open the app</strong></a>
  &nbsp;·&nbsp; <a href="https://github.com/iamthoufic/mneme/releases/latest/download/Mneme.apk"><strong>Download for Android (.apk)</strong></a><br>
  Works offline &nbsp;·&nbsp; No account needed &nbsp;·&nbsp; Web, Android, installable PWA
</p>

![Mneme on a laptop, tablet and phone](docs/screenshots/devices.png)

## How it works

Study a topic, type its name, press Enter. Mneme schedules seven revisions from that day:

| D0 | D1 | D3 | D7 | D14 | D30 | D60 |
|:--:|:--:|:--:|:--:|:---:|:---:|:---:|
| same day | next day | day 3 | day 7 | day 14 | day 30 | day 60 |

Study Otosclerosis on 22 Nov and it comes back on 23 Nov, 25 Nov, 29 Nov, 6 Dec, 22 Dec and 21 Jan.

Miss a revision and it stays on your list as **overdue** until you do it. The later dates never move. That is the whole difference from a flashcard app: your plan is a calendar you can trust, not a queue that rearranges itself.

## A tour

### Today

Overdue first (most days late on top), then due today, then what you have already revised. One tick clears every due step for a topic, with Undo. The bar on the right of each row is the topic's ladder: green done, red missed, yellow due.

![Today](docs/screenshots/laptop-today.png)

### Calendar

Day, Week and Month views of what is due, done and missed, with the selected day's list beside it. Arrow keys or swipe to move, `T` for today, `D` / `W` / `M` to switch view. Export everything to Google Calendar as an `.ics` file.

![Calendar, month view](docs/screenshots/laptop-calendar-month.png)

<details>
<summary>Week view</summary>

![Calendar, week view](docs/screenshots/laptop-calendar-week.png)
</details>

### Topic page

The seven-step ladder with real dates (tick or untick any step), your notes, and flashcards for that topic. Every step says whether it was done on time or how late.

![Topic page](docs/screenshots/laptop-topic.png)

### Topics

Full history grouped by the day you studied, filterable by subject and status, with search across titles and notes.

![Topics](docs/screenshots/laptop-topics.png)

### Flashcards and MCQs

Optional active-recall cards per topic, scheduled with FSRS (the algorithm Anki uses). Space shows the answer, `1`–`4` grades it. Cards can be written by hand, drafted by the AI helper, or sent in from ChatGPT, Claude or Gemini.

![Flashcards](docs/screenshots/laptop-flashcards.png)

### Progress

Topics studied, revisions done, topics that finished all seven, streak, revision rate and how often you revise on the scheduled day. A year activity heatmap (by day or by week), how well you keep each step of the ladder, and progress per subject.

![Progress](docs/screenshots/laptop-progress.png)

### Daily notes

A page for every day: plans, test scores, things to ask in rounds. It also lists what you studied and revised that day.

![Daily notes](docs/screenshots/laptop-daily-notes.png)

### Settings

Dark, light or match the device. Four app icons, four typefaces, text size, 12 or 24-hour clock, daily reminder, Google sign-in, AI helper, backup and restore.

![Settings](docs/screenshots/laptop-settings.png)

### Light theme

<p>
  <img src="docs/screenshots/laptop-today-light.png" width="49%" alt="Today in light theme">
  <img src="docs/screenshots/laptop-progress-light.png" width="49%" alt="Progress in light theme">
</p>

## On your phone

The same app with a bottom bar and a big + button. Swipe in the calendar, long-press the home-screen icon for Add, Calendar and Flashcards.

<p>
  <img src="docs/screenshots/phone-today.png" width="32%" alt="Today on a phone">
  <img src="docs/screenshots/phone-calendar.png" width="32%" alt="Calendar on a phone">
  <img src="docs/screenshots/phone-topic.png" width="32%" alt="Topic page on a phone">
</p>
<p>
  <img src="docs/screenshots/phone-flashcards.png" width="32%" alt="Flashcards on a phone">
  <img src="docs/screenshots/phone-progress.png" width="32%" alt="Progress on a phone">
  <img src="docs/screenshots/phone-more.png" width="32%" alt="More menu on a phone">
</p>

**Light theme**

<p>
  <img src="docs/screenshots/phone-today-light.png" width="32%" alt="Today on a phone, light theme">
  <img src="docs/screenshots/phone-calendar-light.png" width="32%" alt="Calendar on a phone, light theme">
  <img src="docs/screenshots/phone-topic-light.png" width="32%" alt="Topic page on a phone, light theme">
</p>
<p>
  <img src="docs/screenshots/phone-flashcards-light.png" width="32%" alt="Flashcards on a phone, light theme">
  <img src="docs/screenshots/phone-progress-light.png" width="32%" alt="Progress on a phone, light theme">
  <img src="docs/screenshots/phone-more-light.png" width="32%" alt="More menu on a phone, light theme">
</p>

## On a tablet

<p>
  <img src="docs/screenshots/tablet-today.png" width="32%" alt="Today on a tablet">
  <img src="docs/screenshots/tablet-calendar.png" width="32%" alt="Calendar on a tablet">
  <img src="docs/screenshots/tablet-progress.png" width="32%" alt="Progress on a tablet">
</p>

**Light theme**

<p>
  <img src="docs/screenshots/tablet-today-light.png" width="32%" alt="Today on a tablet, light theme">
  <img src="docs/screenshots/tablet-calendar-light.png" width="32%" alt="Calendar on a tablet, light theme">
  <img src="docs/screenshots/tablet-progress-light.png" width="32%" alt="Progress on a tablet, light theme">
</p>

## Everything it does

- **Fast entry.** Type a topic and press Enter. Paste a list and each line becomes a topic. Start with `#path`, `#ent`, `#obg` to switch subject without touching the mouse. Backdate if you forgot yesterday.
- **19 MBBS subjects** ready to go, ordered by professional year. Rename, recolour or add your own.
- **Reminders.** A daily notification when revisions are due.
- **Works offline.** Everything lives on your device first. Installs to the home screen.
- **Google sign-in (optional)** backs up and syncs between phone and laptop.
- **AI helper (optional).** Drafts flashcards, MCQs and high-yield points with your own API key, or with a model that runs entirely on your device.
- **Use your ChatGPT, Claude or Gemini plan.** Quick connect adds Mneme to your assistant as a connector. Ask it for flashcards or MCQs and it sends them straight into the app.
- **Backup and restore** as a JSON file, and calendar export as `.ics`.
- **Keyboard first.** `N` add topics, `Ctrl/⌘ K` or `/` search, `G` then `T C O F D P S` to jump between pages, `?` for the full list.

## Run it locally

Needs Node.js 24.12 or newer. Node 22.12+ also works, with some install warnings.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # scheduler and connector tests
npm run build      # production build in dist/
```

Without any configuration Mneme runs in local mode: data lives in the browser's IndexedDB on that device.

## Deploy on Vercel

1. In Vercel, **Add New → Project → Import** this GitHub repo. The framework is detected as Vite; `vercel.json` already sets the build and SPA routing.
2. Deploy. The site works immediately in local mode.
3. To turn on Google sign-in, follow the next section, add the four `VITE_FIREBASE_*` variables under **Project → Settings → Environment Variables**, and redeploy.

## Google sign-in and sync (Firebase, free tier)

1. Go to [console.firebase.google.com](https://console.firebase.google.com) → **Add project** (Google Analytics is not needed).
2. **Build → Authentication → Get started → Sign-in method → Google → Enable**.
3. **Authentication → Settings → Authorized domains → Add domain**: your Vercel domain. `localhost` is there by default.
4. **Build → Firestore Database → Create database** (production mode, a region near you such as `asia-south1`).
5. **Firestore → Rules**: paste the contents of [`firestore.rules`](firestore.rules) and publish. Each user can only read and write their own data.
6. **Project settings → General → Your apps → Web (`</>`)**: register an app and copy `apiKey`, `authDomain`, `projectId`, `appId` into `.env.local` (copy from `.env.example`) and into Vercel's environment variables.

The Firebase web config is not a secret; access is enforced by the Firestore rules.

**Cost.** Google sign-in only asks for name, email and profile photo. Those are non-sensitive scopes, so the OAuth consent screen can be published without Google verification, with no user cap. Firebase Authentication is free, and Firestore's free tier (50k reads and 20k writes per day, 1 GB) easily covers a few hundred students.

### How sync works

IndexedDB (via Dexie) is always the source of truth, so the app is instant and fully usable offline. Every change is marked dirty; when you are signed in and online, dirty records are pushed to `users/{uid}/…` in Firestore, and changes from your other devices stream back in. Conflicts are last-write-wins per record, except revision ticks, which are merged: a tick made on any device is never lost. Topics you created before signing in are uploaded on first sign-in.

## AI

AI is optional and off by default. Every AI card is shown for review before it is added.

### Your own API key

**Settings → AI helper → API key.** Pick a provider, paste a key, press **Check key**, choose a model. Supported: Google Gemini, OpenAI, Anthropic Claude, xAI Grok, Perplexity, DeepSeek, Qwen, Kimi, Mistral, Groq and OpenRouter.

The key is saved only in that browser. Requests go straight to the provider; if it blocks direct browser calls, they pass through the site's own function ([`api/ai.ts`](api/ai.ts)), which forwards the key and prompt without storing or logging them. Don't put a personal key in Vercel environment variables: anything prefixed `VITE_` ends up in the public JavaScript.

**Free option:** [Google AI Studio](https://aistudio.google.com) gives anyone a free Gemini API key with a daily quota that is plenty for drafting flashcards. On the free tier Google may use your prompts to improve its products, so don't paste anything private.

### On-device model

**Settings → AI helper → On-device** runs an open-weight model inside the browser with [WebLLM](https://github.com/mlc-ai/web-llm) (WebGPU). After a one-time download it works offline and nothing leaves the device.

| Model | Download | Notes |
|---|---|---|
| Qwen 3.5 4B | ≈2.6 GB | Recommended. Accurate cards and MCQs on most laptops |
| Qwen 3.5 9B | ≈5.5 GB | Most accurate. Needs a strong GPU (8 GB) |
| Qwen 3.5 2B | ≈1.4 GB | For phones and older laptops |

Needs WebGPU: recent Chrome or Edge on desktop or Android. The Android app doesn't have WebGPU yet, so use an API key or Connect AI app there.

### ChatGPT, Claude or Gemini subscriptions

A consumer subscription (ChatGPT Plus, Claude Pro, Google AI Pro) can't give another website an API key. Mneme gets around this the other way: **Settings → AI helper → Connect AI app** gives you a connector link to add to your assistant. Ask it something like *"Make 10 NEET-PG MCQs on Otosclerosis and send them to Mneme"* and it replies with a link that imports the set. The cards travel inside the link itself, so nothing is stored on a server.

## Android

- **Android app:** [download Mneme.apk](https://github.com/iamthoufic/mneme/releases/latest/download/Mneme.apk) (11 MB, Android 6 or newer) and open it on your phone. Android asks once to allow installs from your browser. To update, download it again and install over the old one; your notes stay.
- **Build it yourself:** the app is a native build made with [Capacitor](https://capacitorjs.com), with native Google sign-in and scheduled notifications. `npm run apk` builds the APK into `dist-apk/`. It needs JDK 21 (`JAVA_HOME`) and the Android SDK (`ANDROID_HOME`). Without a release key it makes a debug APK for testing; to sign a release, point `MNEME_KEYSTORE` at your own `keystore.properties`.
- **Or install the web app:** open the site in Chrome → menu → **Install app**. It gets its own icon, opens full screen and works offline.
- **iOS:** use Safari → Share → **Add to Home Screen** for now. An App Store build is on the roadmap.

### Notifications

- The Android app schedules reminders natively, so they arrive at your chosen time with the app closed.
- In the browser, you get the reminder while the app is open. An installed web app on Android can also remind you in the background (Chrome decides the exact timing).
- For a guaranteed alarm anywhere, use **Export to Google Calendar (.ics)** and re-export after adding topics.

## Why not fork Anki?

Anki, AnkiDroid and similar apps are built around the card: their scheduler moves every review date based on how well you answered. Mneme's unit is a **topic** on a **fixed** D0–D60 ladder that never moves, which is how most MBBS and NEET-PG students actually plan revision. Forking a card app would mean fighting its data model. Instead Mneme borrows the best open-source parts:

- [`ts-fsrs`](https://github.com/open-spaced-repetition/ts-fsrs) (MIT), the FSRS implementation from the group behind Anki's FSRS, for the optional flashcards.
- [Dexie](https://dexie.org) (Apache-2.0) for the offline database.
- [WebLLM](https://github.com/mlc-ai/web-llm) (Apache-2.0) for on-device AI.
- [Workbox](https://developer.chrome.com/docs/workbox) via `vite-plugin-pwa` for offline caching.
- [Capacitor](https://capacitorjs.com) (MIT) for the Android app.
- [Lucide](https://lucide.dev) icons. Type is Helvetica where the device has it, with [Arimo](https://fonts.google.com/specimen/Arimo) (Helvetica's metrics) bundled for everyone else so it works offline.

## Project structure

```
src/
  lib/
    schedule.ts     the D0–D60 ladder (pure, tested)
    dates.ts        local calendar-day maths
    db.ts           Dexie schema
    repo.ts         every write (stamps records for sync), FSRS cards
    sync.ts         Google sign-in + Firestore sync
    ai.ts           API-key providers and WebLLM
    providers.ts    the list of AI providers
    studyset.ts     flashcard / MCQ sets packed into import links
    tasks.ts        reminders, .ics export, backup
    native.ts       Capacitor (Android) bridges
    stats.ts        analytics
  pages/            Today, Calendar, Topics, TopicPage, Review, Daily notes, Progress, Settings, Import
  components/       Composer (quick add), TopicRow, AI and connector settings, shared UI
  server/           MCP connector (used by api/)
  sw.ts             service worker (offline + background reminder)
api/                Vercel functions: MCP connector and AI proxy
android/            Capacitor Android project
```

## Versions

- `v1` branch / `v1.0.0` tag: the first MVP, kept as it was.
- `main`: the current version.

## Roadmap

- App Store build for iOS
- Push reminders at an exact time on the web (FCM + Vercel cron)
- Import topics from a syllabus PDF with AI
- Subject-wise exam countdowns
- Rich text and images in notes

## License

[MIT](LICENSE) © 2026 Mohamed Thoufic. Third-party logos and product names belong to their owners.

---

<sub>Screenshots are of the live app at mneme-notes.vercel.app, filled with sample study data.</sub>
