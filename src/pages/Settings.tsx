import { useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { Download, Upload, LogOut, Bell, CalendarPlus, Trash2, Cpu, KeyRound } from "lucide-react";
import { account, cloudAvailable, signIn, signOut } from "../lib/sync";
import { settings, setSetting, useStore, type Settings as S } from "../lib/store";
import { download, enableReminders, exportBackup, exportIcs, importBackup, maybeRemind, notifySupported } from "../lib/tasks";
import { hasWebGPU, listGeminiModels, loadLocal, localProgress, LOCAL_MODELS } from "../lib/ai";
import { db } from "../lib/db";
import { addSubject, deleteSubject, updateSubject } from "../lib/repo";
import { SUBJECT_COLORS } from "../lib/subjects";
import { toast, useSubjects } from "../components/ui";

function Section({ title, help, children }: { title: string; help?: string; children: React.ReactNode }) {
  return (
    <section className="settings-section">
      <div>
        <h3>{title}</h3>
        {help && <p className="help">{help}</p>}
      </div>
      <div className="stack">{children}</div>
    </section>
  );
}

const STATUS: Record<string, string> = {
  local: "On this device only",
  connecting: "Connecting…",
  syncing: "Syncing…",
  synced: "Synced",
  offline: "Offline. Changes will sync when you reconnect.",
  error: "Sync problem",
};

export default function Settings() {
  const s = useStore(settings);
  const acc = useStore(account);
  const prog = useStore(localProgress);
  const { list } = useSubjects();
  const dirty = useLiveQuery(async () => (await db.topics.where("dirty").equals(1).count()) + (await db.cards.where("dirty").equals(1).count()), []) ?? 0;
  const [models, setModels] = useState<string[]>([]);
  const [checking, setChecking] = useState(false);
  const [newSubject, setNewSubject] = useState("");
  const file = useRef<HTMLInputElement>(null);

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
    <div className="page narrow">
      <h1 className="display">Settings</h1>

      <Section
        title="Account & sync"
        help="Without signing in, everything stays on this device and works offline. Sign in to back up and sync across your phone and laptop."
      >
        {!cloudAvailable ? (
          <div className="empty small">
            <strong>Cloud sync is not set up on this deployment.</strong>
            Add the Firebase keys from <code>.env.example</code> to Vercel to turn on Google sign-in. Your data is safe on this device meanwhile.
          </div>
        ) : acc.user ? (
          <>
            <div className="hstack">
              {acc.user.photo && <img className="avatar" src={acc.user.photo} alt="" referrerPolicy="no-referrer" />}
              <div>
                <div style={{ fontWeight: 700 }}>{acc.user.name}</div>
                <div className="muted small">{acc.user.email}</div>
              </div>
            </div>
            <div className="hstack small" style={{ fontWeight: 600 }}>
              <span className={`status-dot ${acc.status}`} /> {STATUS[acc.status]}
              {acc.status === "error" && acc.error ? <span className="muted">({acc.error})</span> : null}
              {dirty > 0 && acc.status !== "synced" && <span className="muted">· {dirty} changes waiting</span>}
            </div>
            <div>
              <button className="btn" onClick={() => signOut()}>
                <LogOut size={16} /> Sign out
              </button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>
              Signing out keeps your data on this device.
            </p>
          </>
        ) : (
          <div>
            <button className="btn primary" onClick={() => signIn().catch((e) => toast(e.message))}>
              <GoogleG /> Continue with Google
            </button>
            <p className="muted small">Topics you added on this device are merged into your account.</p>
          </div>
        )}
      </Section>

      <Section title="Daily reminder" help="A notification when you have revisions due. On Android, install Mneme to your home screen for the most reliable reminders.">
        {!notifySupported() ? (
          <p className="muted">This browser cannot show notifications.</p>
        ) : (
          <>
            <div className="hstack">
              <input type="time" className="input" style={{ width: 150 }} value={s.reminderTime} onChange={(e) => setSetting("reminderTime", e.target.value)} />
              {s.remindersOn && Notification.permission === "granted" ? (
                <>
                  <button className="btn" onClick={() => maybeRemind(true)}>
                    <Bell size={16} /> Send a test
                  </button>
                  <button className="btn ghost" onClick={() => setSetting("remindersOn", false)}>
                    Turn off
                  </button>
                </>
              ) : (
                <button
                  className="btn primary"
                  onClick={async () => toast((await enableReminders()) ? "Reminders on" : "Notifications are blocked for this site in your browser settings.")}
                >
                  <Bell size={16} /> Turn on reminders
                </button>
              )}
            </div>
            <div>
              <button className="btn ghost" onClick={async () => download(await exportIcs(), "mneme-revisions.ics")}>
                <CalendarPlus size={16} /> Export to Google Calendar (.ics)
              </button>
              <p className="muted small" style={{ margin: "4px 0 0" }}>
                A backup reminder that works even when the app is closed. Re-export after adding topics.
              </p>
            </div>
          </>
        )}
      </Section>

      <Section
        title="AI helper"
        help="Optional. Drafts flashcards and high-yield points for a topic. Your key and model stay on this device."
      >
        <div className="hstack">
          {(
            [
              ["off", "Off"],
              ["gemini", "Gemini (your key)"],
              ["local", "On-device model"],
            ] as [S["aiProvider"], string][]
          ).map(([v, label]) => (
            <button key={v} className={`chip ${s.aiProvider === v ? "on" : ""}`} onClick={() => setSetting("aiProvider", v)}>
              {label}
            </button>
          ))}
        </div>

        {s.aiProvider === "gemini" && (
          <div className="stack">
            <p className="small muted" style={{ margin: 0 }}>
              Get a free key at <strong>aistudio.google.com → Get API key</strong>. A Gemini app subscription (including the student plan) does not include an
              API key; the free AI Studio tier is enough for this.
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

        {s.aiProvider === "local" && (
          <div className="stack">
            {!hasWebGPU() ? (
              <p className="muted">This browser has no WebGPU, so on-device models cannot run. Use recent Chrome on Android or desktop.</p>
            ) : (
              <>
                <p className="small muted" style={{ margin: 0 }}>
                  Runs an open-weight model inside your browser with WebLLM. One download, then it works offline and nothing leaves your device. Quality is below
                  Gemini; always check the cards.
                </p>
                {LOCAL_MODELS.map((m) => (
                  <label key={m.id} className="hstack" style={{ gap: 12 }}>
                    <input type="radio" name="lm" checked={s.localModel === m.id} onChange={() => setSetting("localModel", m.id)} />
                    <span>
                      <strong>{m.label}</strong> <span className="muted small">· {m.size} · {m.note}</span>
                    </span>
                  </label>
                ))}
                <div className="hstack">
                  <button
                    className="btn"
                    disabled={!!prog}
                    onClick={() =>
                      loadLocal()
                        .then(() => toast("Model ready"))
                        .catch((e) => (localProgress.set(null), toast(e.message)))
                    }
                  >
                    <Cpu size={16} /> {prog ? "Downloading…" : "Download & load"}
                  </button>
                  {prog && <span className="muted small">{Math.round(prog.progress * 100)}%</span>}
                </div>
                {prog && (
                  <div className="progress">
                    <i style={{ width: `${prog.progress * 100}%` }} />
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Section>

      <Section title="Subjects" help="Rename, recolour or add your own. Type #short in the add box to pick a subject quickly.">
        <div className="stack" style={{ gap: 6 }}>
          {list.map((sub) => (
            <div key={sub.id} className="hstack" style={{ gap: 8, flexWrap: "nowrap" }}>
              <input
                type="color"
                value={sub.color}
                list="subject-colors"
                onChange={(e) => updateSubject(sub.id, { color: e.target.value })}
                aria-label={`${sub.name} colour`}
                style={{ width: 34, height: 34, border: 0, background: "none", padding: 0 }}
              />
              <input className="input" defaultValue={sub.name} onBlur={(e) => e.target.value.trim() && updateSubject(sub.id, { name: e.target.value.trim() })} />
              <input
                className="input"
                style={{ width: 96 }}
                defaultValue={sub.short}
                aria-label="Short code"
                onBlur={(e) => e.target.value.trim() && updateSubject(sub.id, { short: e.target.value.trim() })}
              />
              <button
                className="btn ghost icon"
                aria-label={`Delete ${sub.name}`}
                onClick={() => deleteSubject(sub.id).catch((e) => toast(e.message))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <datalist id="subject-colors">
            {SUBJECT_COLORS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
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
          <button className="btn">Add</button>
        </form>
      </Section>

      <Section title="Appearance">
        <div className="hstack">
          {(["dark", "light", "system"] as const).map((t) => (
            <button key={t} className={`chip ${s.theme === t ? "on" : ""}`} onClick={() => setSetting("theme", t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>
      </Section>

      <Section title="Your data" help="A backup file you can keep anywhere. Importing merges with what is already here.">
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
      </Section>

      <p className="muted small mt">
        Mneme 0.1 · Revision ladder D0 · D1 · D3 · D7 · D14 · D30 · D60 · Flashcards use FSRS (ts-fsrs, MIT) · On-device AI via WebLLM (Apache-2.0)
      </p>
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
