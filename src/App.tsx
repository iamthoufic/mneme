import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { X } from "lucide-react";
import { IAdd, ICalendar, ICards, IKeys, IMore, INotes, IProgress, ISearch, ISettings, ISidebar, IToday, ITopics } from "./components/icons";
import { Composer } from "./components/Composer";
import { AiGate } from "./components/AiGate";
import { OtherAccount } from "./components/SignOut";
import { Keys, Logo, Modal, Tooltips, Toaster, openPalette, openQuickAdd, openShortcuts, ui, useSubjects, useToday, useTopics } from "./components/ui";
import { useStore, settings, setSetting } from "./lib/store";

const toggleSidebar = () => setSetting("sidebarCollapsed", !settings.get().sidebarCollapsed);
import { account, cloudAvailable } from "./lib/sync";
import { pending } from "./lib/schedule";
import { altKey, modKey } from "./lib/device";
import Today from "./pages/Today";
import { isNative } from "./lib/native";

const Calendar = lazy(() => import("./pages/Calendar"));
const Library = lazy(() => import("./pages/Library"));
const TopicPage = lazy(() => import("./pages/TopicPage"));
const Stats = lazy(() => import("./pages/Stats"));
const Review = lazy(() => import("./pages/Review"));
const DailyNotes = lazy(() => import("./pages/Notula"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const More = lazy(() => import("./pages/More"));
const Import = lazy(() => import("./pages/Import"));

/** `go` is the second key after G (Gmail / Linear style). */
export const NAV = [
  { to: "/", label: "Today", icon: IToday, end: true, go: "1" },
  { to: "/calendar", label: "Calendar", icon: ICalendar, go: "2" },
  { to: "/topics", label: "Topics", icon: ITopics, go: "3" },
  { to: "/review", label: "Flashcards", icon: ICards, go: "4" },
  { to: "/notes", label: "Daily notes", icon: INotes, go: "5" },
  { to: "/stats", label: "Progress", icon: IProgress, go: "6" },
];
/** Alt (⌥ on Mac) + number jumps between pages. Ctrl/⌘ + number is taken by the browser for tabs. */
const GO: Record<string, string> = { ...Object.fromEntries(NAV.map((n) => [`Digit${n.go}`, n.to])), Digit7: "/settings" };

function useTheme() {
  const { theme } = useStore(settings);
  useEffect(() => {
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0b0b0d" : "#f6f5f1");
    };
    apply();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}

function DueBadge() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const n = topics.filter((t) => pending(t, today).length > 0).length;
  return n ? <span className="tag today">{n}</span> : null;
}

function SyncPill() {
  const a = useStore(account);
  if (!cloudAvailable) return null;
  return (
    <NavLink to="/settings" className="nav-item" style={{ fontSize: 14 }}>
      {a.user?.photo ? <img className="avatar" src={a.user.photo} alt="" referrerPolicy="no-referrer" style={{ width: 20, height: 20 }} /> : <span className={`status-dot ${a.status}`} />}
      {a.user ? (a.status === "synced" ? "Synced" : a.status === "offline" ? "Offline" : a.status === "error" ? "Sync problem" : "Syncing…") : "Sign in to sync"}
    </NavLink>
  );
}

function Sidebar() {
  const { sidebarCollapsed: rail } = useStore(settings);
  const toggle = <button className="icon-btn" onClick={toggleSidebar} data-tip={`${rail ? "Show" : "Hide"} sidebar  ${modKey()}+B`} aria-label={rail ? "Show sidebar" : "Hide sidebar"}>
    <ISidebar size={20} open={!rail} />
  </button>;
  return (
    <nav className={`sidebar ${rail ? "rail" : ""}`} aria-label="Main">
      <div className="brand">
        {toggle}
        <NavLink to="/" aria-label="Mneme home" className="brand-link lbl">
          <Logo size={23} />
        </NavLink>
      </div>
      <button className="btn primary on-light add-topics" onClick={openQuickAdd} data-tip={rail ? "Add topics  N" : undefined}>
        <IAdd size={19} />
        <span className="lbl">Add topics</span>
        <span className="end lbl">
          <kbd>N</kbd>
        </span>
      </button>
      <button className="nav-item" onClick={openPalette} data-tip={rail ? `Search  ${modKey()}+K` : undefined}>
        <ISearch />
        <span className="lbl">Search</span>
        <span className="end lbl">
          <Keys k={[modKey(), "K"]} />
        </span>
      </button>
      {NAV.map(({ to, label, icon: Icon, end, go }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`} data-tip={rail ? `${label}  ${altKey()} ${go}` : undefined}>
          <Icon />
          <span className="lbl">{label}</span>
          <span className="end">
            <span className="hint lbl">
              <Keys k={[altKey(), go]} />
            </span>
            {to === "/" && <DueBadge />}
          </span>
        </NavLink>
      ))}
      <div className="grow" />
      <div className="sidebar-foot">
        {!rail && <SyncPill />}
        <button className="nav-item" onClick={openShortcuts} data-tip={rail ? "Shortcuts  ?" : undefined}>
          <IKeys />
          <span className="lbl">Shortcuts</span>
          <span className="end lbl">
            <kbd>?</kbd>
          </span>
        </button>
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`} data-tip={rail ? `Settings  ${altKey()} 7` : undefined}>
          <ISettings />
          <span className="lbl">Settings</span>
          <span className="end hint lbl">
            <Keys k={[altKey(), "7"]} />
          </span>
        </NavLink>
      </div>
    </nav>
  );
}

function MobileChrome() {
  return (
    <>
      <header className="topbar">
        <NavLink to="/" aria-label="Mneme home" style={{ color: "var(--text)" }}>
          <Logo size={22} />
        </NavLink>
        <div className="hstack" style={{ gap: 2 }}>
          <button className="btn ghost icon" onClick={openPalette} aria-label="Search">
            <ISearch size={21} />
          </button>
          <NavLink to="/settings" className="btn ghost icon" aria-label="Settings">
            <ISettings size={21} />
          </NavLink>
        </div>
      </header>
      <nav className="bottom-nav" aria-label="Main">
        <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
          <IToday size={23} /> Today
        </NavLink>
        <NavLink to="/calendar" className={({ isActive }) => (isActive ? "active" : "")}>
          <ICalendar size={23} /> Calendar
        </NavLink>
        <button className="add-btn" onClick={openQuickAdd} aria-label="Add topics">
          <span className="plus">
            <svg width="24" height="24" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
          </span>
        </button>
        <NavLink to="/topics" className={({ isActive }) => (isActive ? "active" : "")}>
          <ITopics size={23} /> Topics
        </NavLink>
        <NavLink to="/more" className={({ isActive }) => (isActive ? "active" : "")}>
          <IMore size={23} /> More
        </NavLink>
      </nav>
    </>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const nav = useNavigate();
  const topics = useTopics() ?? [];
  const { byId } = useSubjects();
  const [q, setQ] = useState("");
  const [hl, setHl] = useState(0);

  const results = useMemo(() => {
    const w = q.trim().toLowerCase();
    const actions = [
      { key: "add", label: "Add topics", hint: ["N"], icon: IAdd, run: openQuickAdd },
      ...NAV.map((n) => ({ key: n.to, label: n.label, hint: [altKey(), n.go], icon: n.icon, run: () => nav(n.to) })),
      { key: "settings", label: "Settings", hint: [altKey(), "7"], icon: ISettings, run: () => nav("/settings") },
      { key: "keys", label: "Keyboard shortcuts", hint: ["?"], icon: IKeys, run: openShortcuts },
      { key: "sidebar", label: "Show or hide sidebar", hint: [modKey(), "B"], icon: ISidebar, run: toggleSidebar },
    ].filter((a) => !w || a.label.toLowerCase().includes(w));
    const found = w
      ? topics
          .filter((t) => t.title.toLowerCase().includes(w) || t.note.toLowerCase().includes(w))
          .slice(0, 8)
          .map((t) => ({ key: t.id, label: t.title, hint: [] as string[], sub: byId.get(t.subjectId)?.short ?? "", color: byId.get(t.subjectId)?.color, run: () => nav(`/topic/${t.id}`) }))
      : [];
    return [...found, ...actions] as { key: string; label: string; hint: string[]; sub?: string; color?: string; icon?: (p: { size?: number }) => React.ReactNode; run: () => void }[];
  }, [q, topics, byId, nav]);

  const go = (i: number) => {
    const r = results[i];
    if (!r) return;
    onClose();
    r.run();
  };

  return (
    <Modal onClose={onClose} className="palette">
      <input
        className="input"
        autoFocus
        placeholder="Search topics or jump to…"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setHl(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") (e.preventDefault(), setHl((h) => Math.min(h + 1, results.length - 1)));
          if (e.key === "ArrowUp") (e.preventDefault(), setHl((h) => Math.max(h - 1, 0)));
          if (e.key === "Enter") go(hl);
        }}
      />
      <div className="results">
        {results.map((r, i) => (
          <button key={r.key} className={`menu-item ${i === hl ? "hl" : ""}`} onMouseEnter={() => setHl(i)} onClick={() => go(i)}>
            <span className="ico-tile">{r.color ? <span className="swatch sm" style={{ background: r.color, width: 12, height: 12, borderRadius: 4 }} /> : r.icon ? <r.icon size={17} /> : null}</span>
            {r.label}
            <span className="right">{r.hint.length ? <Keys k={r.hint} /> : r.sub}</span>
          </button>
        ))}
        {results.length === 0 && <p className="muted" style={{ padding: "8px 12px" }}>No matches.</p>}
      </div>
    </Modal>
  );
}

type ShortcutGroup = [string, [string, string[]][]];
const SHORTCUTS: ShortcutGroup[] = [
  [
    "Anywhere",
    [
      ["Add topics", ["N"]],
      ["Search and jump", [modKey(), "K"]],
      ["Search (alternative)", ["/"]],
      ["This list", ["?"]],
      ["Show / hide sidebar", [modKey(), "B"]],
    ],
  ],
  ["Go to", [...NAV.map((n): [string, string[]] => [n.label, [altKey(), n.go]]), ["Settings", [altKey(), "7"]]]],
  [
    "Calendar",
    [
      ["Previous / next", ["←", "→"]],
      ["Jump to today", ["T"]],
      ["Day, week, month view", ["D", "W", "M"]],
    ],
  ],
  [
    "Flashcards",
    [
      ["Show answer", ["Space"]],
      ["Again, Hard, Good, Easy", ["1", "2", "3", "4"]],
    ],
  ],
  [
    "Adding topics",
    [
      ["Add", ["Enter"]],
      ["New line (another topic)", ["Shift", "Enter"]],
      ["Switch subject", ["#ent"]],
    ],
  ],
];

function ShortcutSheet({ onClose }: { onClose: () => void }) {
  return (
    <Modal onClose={onClose} className="wide">
      <div className="between" style={{ marginBottom: 6 }}>
        <h2 className="section">Keyboard shortcuts</h2>
        <button className="icon-btn close-x" onClick={onClose} aria-label="Close">
          <X size={18} />
        </button>
      </div>
      <p className="muted small" style={{ margin: "0 0 18px" }}>
        On phones the same actions are one tap away: + adds topics, swipe left or right in the calendar, and long-press the Mneme home-screen icon for Add, Calendar or Flashcards.
      </p>
      <div className="sc-grid" style={{ maxHeight: "62vh", overflow: "auto" }}>
        {SHORTCUTS.map(([group, rows]) => (
          <section key={group} className="sc-card">
            <div className="eyebrow">{group}</div>
            {rows.map(([label, keys]) => (
              <div key={label} className="sc-row">
                <span>{label}</span>
                <Keys k={keys} />
              </div>
            ))}
          </section>
        ))}
      </div>
    </Modal>
  );
}

function ScrollReset() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0); // newer Chrome returns a Promise here; never return it from an effect
  }, [pathname]);
  return null;
}

/** PWA home-screen shortcuts open /?add=1 */
function LaunchActions() {
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get("add") === "1") {
      openQuickAdd();
      setParams({}, { replace: true });
    }
  }, [params, setParams]);
  return null;
}

/** Android app only: back button, system bars, import links, reminders. */
function NativeShell() {
  const nav = useNavigate();
  useEffect(() => {
    if (!isNative) return;
    import("./lib/shell").then(({ startShell }) => startShell((to) => nav(to)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function Shortcuts() {
  const nav = useNavigate();
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      const s = ui.get();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
        return;
      }
      if (mod && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
        return;
      }
      // Alt/⌥ + number works even while typing; use the physical key so ⌥ symbols on Mac don't matter
      if (e.altKey && !mod && GO[e.code]) {
        e.preventDefault();
        ui.set((x) => ({ ...x, quickAdd: false, palette: false, shortcuts: false }));
        nav(GO[e.code]);
        return;
      }
      if (typing || mod || e.altKey || s.quickAdd || s.palette) return;
      if (e.key.toLowerCase() === "n") (e.preventDefault(), openQuickAdd());
      else if (e.key === "/") (e.preventDefault(), openPalette());
      else if (e.key === "?") (e.preventDefault(), openShortcuts());
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [nav]);
  return null;
}

function Overlays() {
  const s = useStore(ui);
  const close = (k: keyof typeof s) => () => ui.set((x) => ({ ...x, [k]: false }));
  return (
    <>
      {s.quickAdd && (
        <Modal onClose={close("quickAdd")}>
          <h2 className="section" style={{ margin: "4px 6px 14px" }}>
            Add what you studied
          </h2>
          <Composer autoFocus onDone={close("quickAdd")} />
        </Modal>
      )}
      {s.palette && <Palette onClose={close("palette")} />}
      {s.shortcuts && <ShortcutSheet onClose={close("shortcuts")} />}
      <AiGate />
      <OtherAccount />
    </>
  );
}

export default function App() {
  useTheme();
  return (
    <BrowserRouter>
      <div className="shell">
        <Sidebar />
        <main className="main">
          <MobileChrome />
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<Today />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/topics" element={<Library />} />
              <Route path="/topic/:id" element={<TopicPage />} />
              <Route path="/review" element={<Review />} />
              <Route path="/notes" element={<DailyNotes />} />
              <Route path="/notula" element={<Navigate to="/notes" replace />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/more" element={<More />} />
              <Route path="/import" element={<Import />} />
              <Route path="*" element={<Today />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <Overlays />
      <ScrollReset />
      <LaunchActions />
      <NativeShell />
      <Shortcuts />
      <Toaster />
      <Tooltips />
    </BrowserRouter>
  );
}
