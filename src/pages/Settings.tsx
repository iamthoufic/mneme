import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Download, Upload, LogOut, Bell, CalendarPlus, Trash2, Moon, Sun, Smartphone, Tablet, Laptop, Monitor,
  Cloud, HardDrive, Palette, Sparkles, Tags, Database, Keyboard, Check, Plus, AlertTriangle, Share2,
} from "lucide-react";
import { account, cloudAvailable, signIn, signOut } from "../lib/sync";
import { settings, setSetting, useStore, type Settings as S } from "../lib/store";
import { deleteAllData, download, enableReminders, exportBackup, exportIcs, importBackup, maybeRemind, notifySupported } from "../lib/tasks";
import { APP_ICONS, FONTS, TEXT_SIZES } from "../lib/appearance";
import { AiSettings } from "../components/AiSettings";
import { TimePicker, formatTime } from "../components/TimePicker";
import claudeSvg from "../assets/ai/anthropic.svg?raw";

const CLAUDE = claudeSvg.replace(/ height="1em"/, ' height="18"').replace(/ width="1em"/, ' width="18"').replace(/<title>.*?<\/title>/, "");
import { db, alive, type Subject } from "../lib/db";
import { addSubject, deleteSubject, updateSubject } from "../lib/repo";
import { SUBJECT_COLORS } from "../lib/subjects";
import { altKey, detectDevice, modKey, type DeviceKind } from "../lib/device";
import { AppIcon, Modal, openShortcuts, toast, useSubjects } from "../components/ui";
import { isNative } from "../lib/native";

const DEVICE_ICON: Record<DeviceKind, typeof Laptop> = { phone: Smartphone, tablet: Tablet, laptop: Laptop, desktop: Monitor };


const STATUS: Record<string, string> = {
  local: "On this device only",
  connecting: "Connecting…",
  syncing: "Syncing…",
  synced: "Synced",
  offline: "Offline. Changes sync when you reconnect.",
  error: "Sync problem",
};

function Cell({ icon: Icon, title, help, className = "", id, children }: { icon: typeof Laptop; title: string; help?: string; className?: string; id?: string; children: React.ReactNode }) {
  return (
    <section className={`cell ${className}`} id={id}>
      <div className="cell-head">
        <span className="ic">
          <Icon size={18} />
        </span>
        <h3>{title}</h3>
      </div>
      {help ? <p className="help">{help}</p> : <div style={{ height: 14 }} />}
      <div className="stack">{children}</div>
    </section>
  );
}

function ThemePicker() {
  const { theme } = useStore(settings);
  const device = detectDevice();
  const DevIcon = DEVICE_ICON[device];
  const options: { v: S["theme"]; label: string; icon: typeof Laptop; preview: React.ReactNode }[] = [
    {
      v: "dark",
      label: "Dark",
      icon: Moon,
      preview: (
        <div className="preview dark">
          <div className="half">
            <i /> <i /> <i className="g" />
          </div>
        </div>
      ),
    },
    {
      v: "light",
      label: "Light",
      icon: Sun,
      preview: (
        <div className="preview light">
          <div className="half">
            <i /> <i /> <i className="g" />
          </div>
        </div>
      ),
    },
    {
      v: "system",
      label: "Device",
      icon: DevIcon,
      preview: (
        <div className="preview">
          <div className="half light">
            <i /> <i />
          </div>
          <div className="half dark">
            <i /> <i />
          </div>
        </div>
      ),
    },
  ];
  return (
    <div className="themes" role="radiogroup" aria-label="Theme">
      {options.map(({ v, label, icon: Icon, preview }) => (
        <button key={v} role="radio" aria-checked={theme === v} className={`theme-card ${theme === v ? "on" : ""}`} onClick={() => setSetting("theme", v)}>
          {preview}
          <span className="label">
            <Icon size={17} /> {label}
            <span className="tick">{theme === v && <Check size={12} strokeWidth={3.5} />}</span>
          </span>
        </button>
      ))}
    </div>
  );
}

function IconPicker() {
  const { appIcon } = useStore(settings);
  return (
    <div className="icon-pick" role="radiogroup" aria-label="App icon">
      {APP_ICONS.map((x) => (
        <button key={x.id} role="radio" aria-checked={appIcon === x.id} className={appIcon === x.id ? "on" : ""} onClick={() => setSetting("appIcon", x.id)}>
          <AppIcon id={x.id} size={52} />
          <span>{x.name}</span>
        </button>
      ))}
    </div>
  );
}

function FontPicker() {
  const { font } = useStore(settings);
  return (
    <div className="font-pick" role="radiogroup" aria-label="Typeface">
      {FONTS.map((f) => (
        <button
          key={f.id}
          role="radio"
          aria-checked={font === f.id}
          className={font === f.id ? "on" : ""}
          onMouseEnter={() => "load" in f && f.load()}
          onClick={() => setSetting("font", f.id)}
        >
          <span className="aa" style={{ fontFamily: f.stack }}>Aa</span>
          <span className="fname">{f.name}</span>
          <span className="fsample">{f.sample}</span>
        </button>
      ))}
    </div>
  );
}

function TextSize() {
  const { textSize } = useStore(settings);
  const pct = Math.round((TEXT_SIZES[textSize] ?? 1) * 100);
  return (
    <div className="size-ctl">
      <button className="a-sm" aria-label="Smaller text" onClick={() => setSetting("textSize", Math.max(0, textSize - 1))}>
        a
      </button>
      {/* one dot per step on a dotted line; the native range on top gives dragging, arrow keys and screen readers */}
      <div className="size-track" style={{ "--p": `${(textSize / (TEXT_SIZES.length - 1)) * 100}%` } as React.CSSProperties}>
        <span className="size-fill" />
        {TEXT_SIZES.map((_, i) => (
          <span key={i} className={`size-dot ${i <= textSize ? "on" : ""} ${i === textSize ? "cur" : ""}`} style={{ left: `${(i / (TEXT_SIZES.length - 1)) * 100}%` }} />
        ))}
        <input
          type="range"
          min={0}
          max={TEXT_SIZES.length - 1}
          step={1}
          value={textSize}
          aria-label="Text size"
          aria-valuetext={`${pct}%`}
          onChange={(e) => setSetting("textSize", Number(e.target.value))}
        />
      </div>
      <button className="a-lg" aria-label="Larger text" onClick={() => setSetting("textSize", Math.min(TEXT_SIZES.length - 1, textSize + 1))}>
        A
      </button>
      <span className="size-val num">{pct}%</span>
    </div>
  );
}

function DeleteAll() {
  const acct = useStore(account);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const counts = useLiveQuery(
    async () => ({
      topics: (await db.topics.toArray()).filter(alive).length,
      cards: (await db.cards.toArray()).filter(alive).length,
      notes: (await db.notes.toArray()).filter((n) => alive(n) && n.body.trim()).length,
    }),
    [],
  );
  return (
    <>
      <button className="btn ghost danger" style={{ alignSelf: "flex-start", paddingLeft: 0 }} onClick={() => setOpen(true)}>
        <Trash2 size={16} /> Delete all my data
      </button>
      {open && (
        <Modal onClose={() => !busy && setOpen(false)} className="sm">
          <div className="cell-head">
            <span className="ic danger-ic">
              <AlertTriangle size={18} />
            </span>
            <h3>Delete everything?</h3>
          </div>
          <p className="muted" style={{ margin: "10px 0 6px" }}>
            This permanently erases <strong>{counts?.topics ?? 0} topics</strong>, <strong>{counts?.cards ?? 0} flashcards</strong> and <strong>{counts?.notes ?? 0} daily notes</strong> from this
            device, and your settings and API keys.
            {acct.user ? <> Your synced copy in your Google account is erased too, so other devices will be cleared the next time they sync.</> : null}
          </p>
          <p className="small" style={{ margin: "0 0 18px" }}>
            <strong>It can't be undone.</strong>{" "}
            <button className="link-btn" disabled={busy} onClick={async () => download(await exportBackup(), `mneme-backup-${new Date().toISOString().slice(0, 10)}.json`)}>
              Export a backup first
            </button>{" "}
            <span className="muted">if you might want it back.</span>
          </p>
          <div className="hstack" style={{ justifyContent: "flex-end" }}>
            <button className="btn ghost" disabled={busy} onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button
              className="btn danger-solid"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await deleteAllData();
                } catch (e) {
                  setBusy(false);
                  toast(navigator.onLine ? `Couldn't delete: ${(e as Error).message}` : "You're offline. Connect to the internet to erase your synced copy, then try again.");
                }
              }}
            >
              <Trash2 size={16} /> {busy ? "Deleting…" : "Delete everything"}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

function SwatchPicker({ subject }: { subject: Subject }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  return (
    <div ref={box} style={{ position: "relative" }}>
      <button className="swatch" style={{ background: subject.color }} aria-label={`${subject.name} colour`} onClick={() => setOpen((o) => !o)} />
      {open && (
        <div className="popover" style={{ top: 38, left: 0, minWidth: 0 }}>
          <div className="swatch-grid">
            {SUBJECT_COLORS.map((c) => (
              <button
                key={c}
                className={`swatch ${c.toLowerCase() === subject.color.toLowerCase() ? "sel" : ""}`}
                style={{ background: c }}
                aria-label={c}
                onClick={() => {
                  updateSubject(subject.id, { color: c });
                  setOpen(false);
                }}
              />
            ))}
            <label className="swatch" style={{ background: "conic-gradient(#e5605c, #d8a84a, #5aae7a, #45a3c8, #7474dc, #d9679f, #e5605c)", cursor: "pointer", position: "relative" }} title="Custom colour">
              <input
                type="color"
                value={subject.color}
                onChange={(e) => updateSubject(subject.id, { color: e.target.value })}
                style={{ opacity: 0, position: "absolute", inset: 0, width: "100%", height: "100%", cursor: "pointer" }}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
}

export default function Settings() {
  const s = useStore(settings);
  const acc = useStore(account);
  const { list } = useSubjects();
  const dirty = useLiveQuery(async () => (await db.topics.where("dirty").equals(1).count()) + (await db.cards.where("dirty").equals(1).count()), []) ?? 0;
  const counts = useLiveQuery(async () => ({ topics: await db.topics.count(), cards: await db.cards.count() }), []);
  const [newSubject, setNewSubject] = useState("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  return (
    <div className="page">
      <h1 className="display">Settings</h1>

      <div className="bento mt">
        {/* ---------- appearance ---------- */}
        <Cell icon={Palette} title="Appearance">
          <div className="appear-grid">
            <div className="set-row">
              <span className="set-lab">Theme</span>
              <ThemePicker />
            </div>
            <div className="set-row">
              <span className="set-lab">App icon</span>
              <IconPicker />
            </div>
            <div className="set-row">
              <span className="set-lab">Typeface</span>
              <FontPicker />
            </div>
            <div className="set-col">
              <div className="set-row">
                <span className="set-lab">Text size</span>
                <TextSize />
              </div>
              <div className="set-row">
                <span className="set-lab">Clock</span>
            <div className="seg">
              {(["12", "24"] as const).map((f) => (
                <button key={f} className={s.timeFormat === f ? "on" : ""} onClick={() => setSetting("timeFormat", f)}>
                  {f === "12" ? "12-hour · 7:30 PM" : "24-hour · 19:30"}
                </button>
              ))}
            </div>
              </div>
            </div>
          </div>
        </Cell>

        {/* ---------- account ---------- */}
        <Cell icon={acc.user ? Cloud : HardDrive} title="Account & sync" className="half">
          {acc.user ? (
            <>
              <div className="hstack">
                {acc.user.photo && <img className="avatar" style={{ width: 40, height: 40 }} src={acc.user.photo} alt="" referrerPolicy="no-referrer" />}
                <div>
                  <div style={{ fontWeight: 700 }}>{acc.user.name}</div>
                  <div className="muted small">{acc.user.email}</div>
                </div>
              </div>
              <div className="hstack small" style={{ fontWeight: 650 }}>
                <span className={`status-dot ${acc.status}`} /> {STATUS[acc.status]}
                {dirty > 0 && acc.status !== "synced" && <span className="muted">· {dirty} waiting</span>}
              </div>
              <div>
                <button className="btn" onClick={() => signOut()}>
                  <LogOut size={16} /> Sign out
                </button>
              </div>
              <p className="muted small" style={{ margin: 0 }}>
                Signing out keeps everything on this device.
              </p>
            </>
          ) : (
            <>
              <div className="hstack" style={{ alignItems: "flex-start", gap: 14 }}>
                
                <div>
                  <div style={{ fontWeight: 700, fontSize: 17 }}>Saved on this device</div>
                  <div className="muted small">
                    {counts ? `${counts.topics} topics, ${counts.cards} cards. ` : ""}Works offline, no account needed.
                  </div>
                </div>
              </div>
              {cloudAvailable ? (
                <div>
                  <button className="btn primary" onClick={() => signIn().catch((e) => toast(e.message))}>
                    <GoogleG /> Continue with Google
                  </button>
                  <p className="muted small" style={{ margin: "8px 0 0" }}>
                    Backs up and syncs between your phone and laptop. Topics already here are kept and merged.
                  </p>
                </div>
              ) : (
                <div>
                  <button className="btn" disabled title="Google sign-in isn't switched on for this site yet">
                    <GoogleG /> Continue with Google
                  </button>
                  <p className="muted small" style={{ margin: "8px 0 0" }}>
                    Google sync is coming soon. Use <strong>Export backup</strong> below to keep a copy meanwhile.
                  </p>
                </div>
              )}
            </>
          )}
        </Cell>

        {/* ---------- reminders ---------- */}
        <Cell icon={Bell} title="Daily reminder" help={`A nudge at ${formatTime(s.reminderTime, s.timeFormat)} when revisions are due.${isNative ? " It arrives even when Mneme is closed." : " On Android, install Mneme to the home screen for the most reliable reminders."}`} className="half">
          {!notifySupported() ? (
            <p className="muted">This browser can't show notifications.</p>
          ) : (
            <div className="hstack">
              <TimePicker value={s.reminderTime} onChange={(v) => setSetting("reminderTime", v)} label="Reminder time" />
              {s.remindersOn && Notification.permission === "granted" ? (
                <>
                  <button className="btn" onClick={() => maybeRemind(true)}>
                    Test
                  </button>
                  <button className="btn ghost" onClick={() => setSetting("remindersOn", false)}>
                    Turn off
                  </button>
                </>
              ) : (
                <button className="btn primary" onClick={async () => toast((await enableReminders()) ? "Reminders on" : "Notifications are blocked for this site in your browser settings.")}>
                  Turn on
                </button>
              )}
            </div>
          )}
          <button className="btn ghost" style={{ alignSelf: "flex-start", paddingLeft: 0 }} onClick={async () => download(await exportIcs(), "mneme-revisions.ics")}>
            <CalendarPlus size={16} /> Add revisions to Google Calendar (.ics)
          </button>
        </Cell>

        {/* ---------- AI ---------- */}
        <Cell icon={Sparkles} title="AI helper" id="ai" help="Optional. Drafts flashcards and high-yield points for a topic. Bring a key from any major provider, or run a small model on this device.">
          <AiSettings />
        </Cell>

        {/* ---------- subjects ---------- */}
        <Cell icon={Tags} title="Subjects" help="Tap a colour to change it. The short code is what you type after # when adding topics.">
          <div className="stack" style={{ gap: 6 }}>
            {list.map((sub) => (
              <div key={sub.id} className="hstack" style={{ gap: 10, flexWrap: "nowrap" }}>
                <SwatchPicker subject={sub} />
                <input className="input" defaultValue={sub.name} onBlur={(e) => e.target.value.trim() && updateSubject(sub.id, { name: e.target.value.trim() })} />
                <div style={{ position: "relative", width: 110, flex: "none" }}>
                  <span style={{ position: "absolute", left: 12, top: 12, color: "var(--muted)", fontWeight: 700 }}>#</span>
                  <input
                    className="input"
                    style={{ paddingLeft: 26 }}
                    defaultValue={sub.short.toLowerCase()}
                    aria-label="Short code"
                    onBlur={(e) => e.target.value.trim() && updateSubject(sub.id, { short: e.target.value.trim() })}
                  />
                </div>
                <button className="btn ghost icon" aria-label={`Delete ${sub.name}`} onClick={() => deleteSubject(sub.id).catch((e) => toast(e.message))}>
                  <Trash2 size={16} />
                </button>
              </div>
            ))}
          </div>
          <form
            className="hstack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newSubject.trim()) return;
              await addSubject(newSubject);
              setNewSubject("");
            }}
          >
            <input className="input" style={{ flex: 1 }} placeholder="New subject" value={newSubject} onChange={(e) => setNewSubject(e.target.value)} />
            <button className="btn">
              <Plus size={16} /> Add
            </button>
          </form>
        </Cell>

        {/* ---------- shortcuts ---------- */}
        <Cell icon={Keyboard} title="Shortcuts" help="Press ? anywhere to see them all." className="half">
          <div className="key-list">
            {(
              [
                [["N"], "Add topics"],
                [[modKey(), "K"], "Search"],
                [[altKey(), "1–7"], "Jump to a page"],
                [[modKey(), "B"], "Hide the sidebar"],
              ] as [string[], string][]
            ).map(([keys, what]) => (
              <div key={what}>
                <span className="keys">
                  {keys.map((k) => (
                    <kbd key={k}>{k}</kbd>
                  ))}
                </span>
                <span>{what}</span>
              </div>
            ))}
          </div>
          <div>
            <button className="btn" onClick={openShortcuts}>
              <Keyboard size={16} /> Show all shortcuts
            </button>
          </div>
        </Cell>

        {/* ---------- data ---------- */}
        <Cell icon={Database} title="Your data" className="half" help="Everything lives on this device. Export a backup file to keep anywhere; importing merges with what's already here.">
          <div className="hstack">
            <button className="btn" onClick={async () => download(await exportBackup(), `mneme-backup-${new Date().toISOString().slice(0, 10)}.json`)}>
              <Download size={16} /> Export backup
            </button>
            <button className="btn" onClick={() => file.current?.click()}>
              <Upload size={16} /> Import backup
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  toast(`Imported ${await importBackup(f)} records`);
                } catch (err) {
                  toast((err as Error).message);
                }
                e.target.value = "";
              }}
            />
          </div>
          <DeleteAll />
        </Cell>
      </div>

      <About />
    </div>
  );
}

const CREDITS: [string, string, string][] = [
  ["React", "Interface", "https://react.dev"],
  ["Vite", "Build tool", "https://vite.dev"],
  ["Dexie", "Offline database", "https://dexie.org"],
  ["ts-fsrs", "Flashcard scheduling", "https://github.com/open-spaced-repetition/ts-fsrs"],
  ["WebLLM", "On-device AI runtime", "https://github.com/mlc-ai/web-llm"],
  ["Qwen", "Open model for on-device AI", "https://huggingface.co/mlc-ai"],
  ["Workbox", "Offline support", "https://developer.chrome.com/docs/workbox"],
  ["Lucide", "Interface icons", "https://lucide.dev"],
  ["Lobe Icons", "AI provider logos", "https://github.com/lobehub/lobe-icons"],
  ["Radix Colors", "Colour scales", "https://www.radix-ui.com/colors"],
  ["Arimo", "Typeface, via Fontsource", "https://fontsource.org/fonts/arimo"],
  ["Source Serif 4", "Serif typeface", "https://fontsource.org/fonts/source-serif-4"],
  ["Nunito", "Rounded typeface", "https://fontsource.org/fonts/nunito"],
  ["JetBrains Mono", "Mono typeface", "https://fontsource.org/fonts/jetbrains-mono"],
];

const SOCIAL = [
  {
    name: "GitHub",
    handle: "@iamthoufic",
    href: "https://github.com/iamthoufic",
    size: 42,
    path: "M12 .3a12 12 0 00-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 016 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 011.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .32.21.69.82.57A12 12 0 0012 .3",
  },
  {
    name: "X",
    handle: "@iamthoufic",
    href: "https://x.com/iamthoufic",
    size: 38,
    path: "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z",
  },
  {
    name: "LinkedIn",
    handle: "mohamedthoufic",
    href: "https://www.linkedin.com/in/mohamedthoufic/",
    size: 36,
    path: "M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 110-4.13 2.06 2.06 0 010 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z",
  },
];

function About() {
  return (
    <section className="about mt-l" id="about">
      <div className="about-grid">
        <div className="about-card hero">
          <div className="hstack" style={{ gap: 16 }}>
            <AppIcon size={64} />
            <div>
              <div className="about-title big">Mneme</div>
              <div className="muted">Revision planner for MBBS and NEET-PG</div>
            </div>
          </div>
          <p>
            Study a topic once and Mneme brings it back on <strong>day 0, 1, 3, 7, 14, 30 and 60</strong>. Miss a day and it waits as overdue; the later dates never move.
          </p>
          <ul className="about-points">
            <li>
              <strong>One line per topic.</strong> Type what you studied, tag the subject with #, and the whole revision ladder is planned.
            </li>
            <li>
              <strong>Flashcards and MCQs.</strong> Write your own, or let AI draft NEET-PG style questions from your notes: on this device, with your own key, or from ChatGPT and Claude.
            </li>
            <li>
              <strong>Yours alone.</strong> Everything stays on your device and works offline.{isNative ? null : " Install it to your home screen like an app."}
            </li>
          </ul>
          <p className="about-name">Named after Mneme, the Greek muse of memory.</p>
          <div className="facts">
            <div>
              <strong>Free</strong>
              <span>No ads, no paywall</span>
            </div>
            <div>
              <strong>Offline</strong>
              <span>Saved on your device</span>
            </div>
            <div>
              <strong>Private</strong>
              <span>No account needed</span>
            </div>
          </div>
        </div>

        <div className="about-card">
          <div className="eyebrow">Developer</div>
          <div className="hstack" style={{ gap: 16, marginTop: 14 }}>
            <img className="dev-avatar" src="/developer.webp" alt="" width={60} height={60} />
            <div>
              <div className="about-title big">Mohamed Thoufic</div>
              <div className="muted">Designed and built Mneme</div>
            </div>
          </div>
          <div className="social-bento">
            {SOCIAL.map((x) => (
              <a key={x.name} href={x.href} target="_blank" rel="noreferrer" aria-label={`${x.name} ${x.handle}`} className={`sb sb-${x.name.toLowerCase()}`}>
                <span className="sb-top">
                  <span className="sb-logo">
                    <svg style={{ width: `min(${x.size * 0.92}%, ${x.size * 1.25}px)`, height: "auto" }} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d={x.path} />
                    </svg>
                  </span>
                </span>
                <span className="sb-name">{x.name}</span>
                <span className="sb-handle">{x.handle}</span>
              </a>
            ))}
          </div>
          <div className="share-row">
            <span>
              <strong>Share Mneme with your batch</strong>
              <small>Free for every MBBS and NEET-PG student</small>
            </span>
            <button
              className="btn sm"
              onClick={async () => {
                const url = "https://mneme-notes.vercel.app";
                try {
                  if (navigator.share) await navigator.share({ title: "Mneme", text: "Revision planner for MBBS and NEET-PG", url });
                  else {
                    await navigator.clipboard.writeText(url);
                    toast("Link copied");
                  }
                } catch {
                  /* share sheet closed */
                }
              }}
            >
              <Share2 size={14} /> Share
            </button>
          </div>
          <div className="built-with">
            <span className="claude-tile" aria-hidden dangerouslySetInnerHTML={{ __html: CLAUDE }} />
            <span>
              Built with <strong>Claude Code</strong>, Anthropic's AI coding tool, as a pair programmer.
            </span>
          </div>
        </div>
      </div>

      <div className="about-card" style={{ marginTop: 12 }}>
        <div className="between">
          <div className="eyebrow">Built with open source</div>
          <span className="muted small">Thank you to every maintainer</span>
        </div>
        <div className="credit-list">
          {CREDITS.map(([name, what, href]) => (
            <a key={name} href={href} target="_blank" rel="noreferrer">
              <strong>{name}</strong>
              <span>{what}</span>
            </a>
          ))}
        </div>
        <p className="muted small" style={{ margin: "18px 0 0" }}>
          Product names and logos belong to their owners and are shown only to identify each service.
        </p>
      </div>
    </section>
  );
}

function GoogleG() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
