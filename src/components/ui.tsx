import { useEffect, useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check as CheckIcon } from "lucide-react";
import { db, alive, type Subject, type Topic } from "../lib/db";
import { todayKey, type DayKey } from "../lib/dates";
import { stages, type StageStatus } from "../lib/schedule";
import { createStore, settings, useStore } from "../lib/store";
import { iconSrc, type AppIconId } from "../lib/appearance";

// ---------- brand ----------
/** Mneme mark: two overlapping recall peaks, the second higher. Drawn in currentColor. */
export function Mark({ size = 26 }: { size?: number }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 2 32 27" fill="none" aria-hidden>
      <clipPath id={id}>
        <rect x="0" y="0" width="32" height="27" />
      </clipPath>
      <g clipPath={`url(#${CSS.escape(id)})`} stroke="currentColor" strokeWidth="3.8" strokeLinejoin="miter" strokeMiterlimit={10}>
        <path d="M2.5 30 L10.5 11 L18.5 30" />
        <path d="M12.5 30 L21 5 L29.5 30" />
      </g>
    </svg>
  );
}

/** The app icon the user picked in Settings → Appearance. */
export function AppIcon({ size = 26, id }: { size?: number; id?: AppIconId }) {
  const { appIcon } = useStore(settings);
  return <img className="app-icon" src={iconSrc(id ?? appIcon, size)} width={size} height={size} alt="" draggable={false} />;
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 9, color: "var(--text)" }}>
      <AppIcon size={Math.round(size * 1.2)} />
      <span style={{ fontFamily: "var(--font-display)", fontWeight: 700, fontSize: size * 0.98, letterSpacing: "-0.05em", lineHeight: 1 }}>
        mneme
      </span>
    </span>
  );
}

// ---------- data hooks ----------
export function useToday(): DayKey {
  const [day, setDay] = useState(todayKey());
  useEffect(() => {
    const tick = () => setDay(todayKey());
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return day;
}

export function useSubjects(): { list: Subject[]; byId: Map<string, Subject> } {
  const list = useLiveQuery(async () => (await db.subjects.orderBy("order").toArray()).filter(alive), []) ?? [];
  return { list, byId: new Map(list.map((s) => [s.id, s])) };
}

export function useTopics(): Topic[] | undefined {
  return useLiveQuery(async () => (await db.topics.orderBy("createdAt").reverse().toArray()).filter(alive), []);
}

// ---------- small pieces ----------
export function Check({ on, tone, onClick, label }: { on: boolean; tone?: StageStatus; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      className={`check ${on ? "on" : tone ?? ""}`}
      aria-pressed={on}
      aria-label={label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick();
      }}
    >
      <CheckIcon size={18} strokeWidth={3.2} />
    </button>
  );
}

export function Track({ topic, today }: { topic: Topic; today: DayKey }) {
  return (
    <span className="track" aria-label="Revision progress">
      {stages(topic, today).map((s) => (
        <i key={s.index} className={s.status === "upcoming" ? "" : s.status} title={`${s.label}: ${s.status}`} />
      ))}
    </span>
  );
}

export function SubjectTag({ subject }: { subject?: Subject }) {
  if (!subject) return <span className="subj">No subject</span>;
  return (
    <span className="subj">
      <span className="dot" style={{ background: subject.color }} />
      {subject.name}
    </span>
  );
}

export function Modal({ children, onClose, className = "" }: { children: ReactNode; onClose: () => void; className?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`modal ${className}`} role="dialog" aria-modal="true">
        {children}
      </div>
    </div>,
    document.body,
  );
}

// ---------- toast ----------
interface ToastMsg {
  id: number;
  text: string;
  sub?: string;
  kind: "success" | "info";
  ms: number;
  action?: { label: string; run: () => void };
}
const toastStore = createStore<ToastMsg | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | undefined;

/** toast("Saved") for a note; pass sub/kind for a richer confirmation with an Undo. */
export function toast(text: string, action?: ToastMsg["action"], opts: { sub?: string; kind?: ToastMsg["kind"] } = {}) {
  clearTimeout(toastTimer);
  const ms = action ? 6000 : 3400;
  toastStore.set({ id: Date.now(), text, action, sub: opts.sub, kind: opts.kind ?? (opts.sub ? "success" : "info"), ms });
  toastTimer = setTimeout(() => toastStore.set(null), ms);
}

export function Toaster() {
  const t = useStore(toastStore);
  if (!t) return null;
  return (
    <div className={`toast2 ${t.kind}`} role="status" key={t.id}>
      {t.kind === "success" && (
        <span className="t-ic">
          <CheckIcon size={16} strokeWidth={3} />
        </span>
      )}
      <span className="t-text">
        <span className="t-title">{t.text}</span>
        {t.sub && <span className="t-sub">{t.sub}</span>}
      </span>
      {t.action && (
        <button
          className="t-btn"
          onClick={() => {
            t.action!.run();
            toastStore.set(null);
          }}
        >
          {t.action.label}
        </button>
      )}
      <i className="t-timer" style={{ animationDuration: `${t.ms}ms` }} />
    </div>
  );
}

// ---------- floating tooltip for [data-tip] (never clipped by overflow) ----------
export function Tooltips() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.("[data-tip]") as HTMLElement | null;
      if (!el || !el.dataset.tip) return setTip(null);
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip, x: r.right + 12, y: r.top + r.height / 2 });
    };
    const hide = () => setTip(null);
    document.addEventListener("mouseover", over);
    document.addEventListener("scroll", hide, true);
    document.addEventListener("mousedown", hide);
    return () => {
      document.removeEventListener("mouseover", over);
      document.removeEventListener("scroll", hide, true);
      document.removeEventListener("mousedown", hide);
    };
  }, []);
  if (!tip) return null;
  return createPortal(
    <div className="ftip" style={{ left: tip.x, top: tip.y }} role="tooltip">
      {tip.text}
    </div>,
    document.body,
  );
}

// ---------- global UI state ----------
export const ui = createStore<{ quickAdd: boolean; palette: boolean; shortcuts: boolean }>({ quickAdd: false, palette: false, shortcuts: false });
export const openShortcuts = () => ui.set((s) => ({ ...s, shortcuts: true }));

const LABEL: Record<string, string> = { Enter: "↵ Enter", Shift: "⇧ Shift", Space: "Space", "←": "←", "→": "→" };

/** Separate keycaps, no "+": reads faster and matches how the keys look. */
export function Keys({ k }: { k: string[] }) {
  return (
    <span className="keys" aria-label={k.join(" ")}>
      {k.map((x, i) => (
        x.startsWith("#") ? (
          <code key={i} className="token">
            {x}
          </code>
        ) : (
          <kbd key={i} className={x.length > 4 ? "wide" : undefined}>
            {LABEL[x] ?? x}
          </kbd>
        )
      ))}
    </span>
  );
}
export const openQuickAdd = () => ui.set((s) => ({ ...s, quickAdd: true }));
export const openPalette = () => ui.set((s) => ({ ...s, palette: true }));
