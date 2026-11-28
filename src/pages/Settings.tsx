import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Download, Upload, LogOut, Bell, CalendarPlus, Trash2, Cpu, KeyRound, Moon, Sun, Smartphone, Tablet, Laptop, Monitor,
  Cloud, HardDrive, Palette, Sparkles, Tags, Database, Keyboard, Check, Plus, ShieldCheck,
} from "lucide-react";
import { account, cloudAvailable, signIn, signOut } from "../lib/sync";
import { settings, setSetting, useStore, type Settings as S } from "../lib/store";
import { download, enableReminders, exportBackup, exportIcs, importBackup, maybeRemind, notifySupported } from "../lib/tasks";
import { hasWebGPU, listGeminiModels, loadLocal, localProgress, LOCAL_MODELS } from "../lib/ai";
import { db, type Subject } from "../lib/db";
import { addSubject, deleteSubject, updateSubject } from "../lib/repo";
import { SUBJECT_COLORS } from "../lib/subjects";
import { detectDevice, type DeviceKind } from "../lib/device";
import { Mark, openShortcuts, toast, useSubjects } from "../components/ui";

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
            <label className="swatch" style={{ background: "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)", cursor: "pointer", position: "relative" }} title="Custom colour">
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
  const prog = useStore(localProgress);
  const { list } = useSubjects();
  const dirty = useLiveQuery(async () => (await db.topics.where("dirty").equals(1).count()) + (await db.cards.where("dirty").equals(1).count()), []) ?? 0;
  const counts = useLiveQuery(async () => ({ topics: await db.topics.count(), cards: await db.cards.count() }), []);
  const [models, setModels] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (location.hash) document.querySelector(location.hash)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const checkKey = async () => {
    setChecking(true);
    try {
      const m = await listGeminiModels(s.geminiKey.trim());
      setModels(m);
      if (!s.geminiModel || !m.includes(s.geminiModel)) setSetting("geminiModel", m[0] ?? "");
      toast(`Key works. ${m.length} models available.`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className="page">
      <h1 className="display">Settings</h1>

      <div className="bento mt">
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
                <span className="status-dot local" style={{ marginTop: 8 }} />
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

        {/* ---------- appearance ---------- */}
        <Cell icon={Palette} title="Appearance" className="half">
          <ThemePicker />
        </Cell>

        {/* ---------- reminders ---------- */}
        <Cell icon={Bell} title="Daily reminder" help="A nudge when revisions are due. On Android, install Mneme to the home screen for the most reliable reminders." className="half">
          {!notifySupported() ? (
            <p className="muted">This browser can't show notifications.</p>
          ) : (
            <div className="hstack">
              <input type="time" className="input" style={{ width: 140 }} value={s.reminderTime} onChange={(e) => setSetting("reminderTime", e.target.value)} />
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

        {/* ---------- shortcuts ---------- */}
        <Cell icon={Keyboard} title="Shortcuts" help="Press ? anywhere to see them. N adds topics, G then a letter jumps between pages." className="half">
          <div>
            <button className="btn" onClick={openShortcuts}>
              <Keyboard size={16} /> Show all shortcuts
            </button>
          </div>
        </Cell>

        {/* ---------- AI ---------- */}
        <Cell icon={Sparkles} title="AI helper" id="ai" help="Optional. Drafts flashcards and high-yield points for a topic. Your key stays on this device.">
          <div className="seg" style={{ alignSelf: "flex-start" }}>
            {(
              [
                ["off", "Off"],
                ["gemini", "Gemini key"],
                ["local", "On-device"],
              ] as [S["aiProvider"], string][]
            ).map(([v, label]) => (
              <button key={v} className={s.aiProvider === v ? "on" : ""} onClick={() => setSetting("aiProvider", v)}>
                {label}
              </button>
            ))}
          </div>

          {s.aiProvider === "gemini" && (
            <div className="stack">
              <p className="small muted" style={{ margin: 0 }}>
                Free key: <strong>aistudio.google.com → Get API key</strong>. A Gemini app subscription (including the student plan) doesn't include API access, but the free AI
                Studio key is enough.
              </p>
              <div className="hstack">
                <div style={{ position: "relative", flex: "1 1 300px" }}>
                  <KeyRound size={16} style={{ position: "absolute", left: 14, top: 15, color: "var(--muted)" }} />
                  <input
                    className="input"
                    type="password"
                    autoComplete="off"
                    style={{ paddingLeft: 40 }}
                    placeholder="Paste your Gemini API key"
                    value={s.geminiKey}
                    onChange={(e) => setSetting("geminiKey", e.target.value.trim())}
                  />
                </div>
                <button className="btn" disabled={!s.geminiKey || checking} onClick={checkKey}>
                  {checking ? "Checking…" : "Check key"}
                </button>
              </div>
              {(models.length > 0 || s.geminiModel) && (
                <label className="field">
                  <span>Model</span>
                  <select className="select" value={s.geminiModel} onChange={(e) => setSetting("geminiModel", e.target.value)}>
                    {(models.length ? models : [s.geminiModel]).map((m) => (
                      <option key={m}>{m}</option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}

          {s.aiProvider === "local" &&
            (!hasWebGPU() ? (
              <p className="muted">This browser has no WebGPU, so on-device models can't run. Use recent Chrome or Edge.</p>
            ) : (
              <div className="stack">
                <p className="small muted" style={{ margin: 0 }}>
                  An open-weight model running in your browser (WebLLM). One download, then offline and private. Less accurate than Gemini; check every card.
                </p>
                <div className="themes">
                  {LOCAL_MODELS.map((m) => (
                    <button key={m.id} className={`theme-card ${s.localModel === m.id ? "on" : ""}`} onClick={() => setSetting("localModel", m.id)}>
                      <span className="label">
                        <Cpu size={16} /> {m.label}
                        <span className="tick">{s.localModel === m.id && <Check size={12} strokeWidth={3.5} />}</span>
                      </span>
                      <span className="small muted" style={{ padding: "0 2px" }}>
                        {m.size} · {m.note}
                      </span>
                    </button>
                  ))}
                </div>
                <div className="hstack">
                  <button className="btn" disabled={!!prog} onClick={() => loadLocal().then(() => toast("Model ready")).catch((e) => (localProgress.set(null), toast(e.message)))}>
                    <Download size={16} /> {prog ? "Downloading…" : "Download & load"}
                  </button>
                  {prog && <span className="muted small">{Math.round(prog.progress * 100)}%</span>}
                </div>
                {prog && (
                  <div className="progress">
                    <i style={{ width: `${prog.progress * 100}%` }} />
                  </div>
                )}
              </div>
            ))}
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

        {/* ---------- data ---------- */}
        <Cell icon={Database} title="Your data" help="A backup file you can keep anywhere. Importing merges with what's already here.">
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
        </Cell>
      </div>

      <footer className="mt-l" style={{ borderTop: "1px solid var(--line)", paddingTop: 28 }}>
        <div className="between" style={{ alignItems: "flex-start" }}>
          <div className="hstack" style={{ gap: 14, alignItems: "flex-start" }}>
            <span style={{ color: "var(--text)" }}>
              <Mark size={30} />
            </span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 17 }}>Mneme</div>
              <div className="muted small">Study once. Revise on D0, 1, 3, 7, 14, 30, 60.</div>
            </div>
          </div>
          <div className="hstack small muted" style={{ gap: 8 }}>
            <ShieldCheck size={16} /> Your notes never leave this device unless you sign in.
          </div>
        </div>
        <p className="muted small" style={{ marginTop: 18 }}>
          Built with open source: ts-fsrs (flashcard scheduling), Dexie (offline storage), WebLLM (on-device AI), Workbox, Lucide icons and the Arimo typeface.
        </p>
      </footer>
    </div>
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
