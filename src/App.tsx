import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { CalendarDays, Home, Layers, LibraryBig, BarChart3, NotebookPen, Settings as Cog, Plus, Search, Menu, Keyboard } from "lucide-react";
import { Composer } from "./components/Composer";
import { AiGate } from "./components/AiGate";
import { Keys, Logo, Mark, Modal, Toaster, openPalette, openQuickAdd, openShortcuts, ui, useSubjects, useToday, useTopics } from "./components/ui";
import { useStore, settings } from "./lib/store";
import { account, cloudAvailable } from "./lib/sync";
import { pending } from "./lib/schedule";
import { modKey } from "./lib/device";
import Today from "./pages/Today";

const Calendar = lazy(() => import("./pages/Calendar"));
const Library = lazy(() => import("./pages/Library"));
const TopicPage = lazy(() => import("./pages/TopicPage"));
const Stats = lazy(() => import("./pages/Stats"));
const Review = lazy(() => import("./pages/Review"));
const DailyNotes = lazy(() => import("./pages/Notula"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const More = lazy(() => import("./pages/More"));

/** `go` is the second key after G (Gmail / Linear style). */
export const NAV = [
  { to: "/", label: "Today", icon: Home, end: true, go: "T" },
  { to: "/calendar", label: "Calendar", icon: CalendarDays, go: "C" },
  { to: "/topics", label: "Topics", icon: LibraryBig, go: "O" },
  { to: "/review", label: "Flashcards", icon: Layers, go: "F" },
  { to: "/notes", label: "Daily notes", icon: NotebookPen, go: "D" },
  { to: "/stats", label: "Progress", icon: BarChart3, go: "P" },
];
const GO: Record<string, string> = { ...Object.fromEntries(NAV.map((n) => [n.go.toLowerCase(), n.to])), s: "/settings" };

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
  return (
    <nav className="sidebar" aria-label="Main">
      <div className="brand">
        <Logo size={26} />
      </div>
      <button className="btn primary on-light" style={{ justifyContent: "flex-start", marginBottom: 10 }} onClick={openQuickAdd}>
        <Plus size={18} /> Add topics
        <span style={{ marginLeft: "auto" }}>
          <kbd>N</kbd>
        </span>
      </button>
      <button className="nav-item" onClick={openPalette}>
        <Search size={19} /> Search
        <span className="end">
          <Keys k={[modKey(), "K"]} />
        </span>
      </button>
      {NAV.map(({ to, label, icon: Icon, end, go }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
          <Icon size={19} /> {label}
          <span className="end">
            <span className="hint">
              <Keys k={["G", go]} />
            </span>
            {to === "/" && <DueBadge />}
          </span>
        </NavLink>
      ))}
      <div className="grow" />
      <div className="sidebar-foot">
        <SyncPill />
        <button className="nav-item" onClick={openShortcuts}>
          <Keyboard size={19} /> Shortcuts
          <span className="end">
            <kbd>?</kbd>
          </span>
        </button>
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
          <Cog size={19} /> Settings
          <span className="end hint">
            <Keys k={["G", "S"]} />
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
            <Search size={20} />
          </button>
          <NavLink to="/settings" className="btn ghost icon" aria-label="Settings">
            <Cog size={20} />
          </NavLink>
        </div>
      </header>
      <nav className="bottom-nav" aria-label="Main">
        <NavLink to="/" end className={({ isActive }) => (isActive ? "active" : "")}>
          <Home size={22} /> Today
        </NavLink>
        <NavLink to="/calendar" className={({ isActive }) => (isActive ? "active" : "")}>
          <CalendarDays size={22} /> Calendar
        </NavLink>
        <button className="add-btn" onClick={openQuickAdd} aria-label="Add topics">
          <span className="plus">
            <Plus size={24} strokeWidth={2.6} />
          </span>
        </button>
        <NavLink to="/topics" className={({ isActive }) => (isActive ? "active" : "")}>
          <LibraryBig size={22} /> Topics
        </NavLink>
        <NavLink to="/more" className={({ isActive }) => (isActive ? "active" : "")}>
          <Menu size={22} /> More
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
      { key: "add", label: "Add topics", hint: ["N"], run: openQuickAdd },
      ...NAV.map((n) => ({ key: n.to, label: `Go to ${n.label}`, hint: ["G", n.go], run: () => nav(n.to) })),
      { key: "settings", label: "Go to Settings", hint: ["G", "S"], run: () => nav("/settings") },
      { key: "keys", label: "Keyboard shortcuts", hint: ["?"], run: openShortcuts },
    ].filter((a) => !w || a.label.toLowerCase().includes(w));
    const found = w
      ? topics
          .filter((t) => t.title.toLowerCase().includes(w) || t.note.toLowerCase().includes(w))
          .slice(0, 8)
          .map((t) => ({ key: t.id, label: t.title, hint: [] as string[], sub: byId.get(t.subjectId)?.short ?? "", color: byId.get(t.subjectId)?.color, run: () => nav(`/topic/${t.id}`) }))
      : [];
    return [...found, ...actions] as { key: string; label: string; hint: string[]; sub?: string; color?: string; run: () => void }[];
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
            {r.color ? <span className="swatch sm" style={{ background: r.color, width: 14, height: 14, borderRadius: 4 }} /> : <Mark size={14} />}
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
    ],
  ],
  ["Go to", [...NAV.map((n): [string, string[]] => [n.label, ["G", n.go]]), ["Settings", ["G", "S"]]]],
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
    <Modal onClose={onClose}>
      <h2 className="section" style={{ marginBottom: 6 }}>
        Keyboard shortcuts
      </h2>
      <p className="muted small" style={{ margin: "0 0 18px" }}>
        On phones the same actions live in the bottom bar: + adds topics, and long-pressing the Mneme icon jumps straight to Add, Calendar or Flashcards.
      </p>
      <div className="stack" style={{ gap: 20, maxHeight: "60vh", overflow: "auto" }}>
        {SHORTCUTS.map(([group, rows]) => (
          <div key={group}>
            <div className="eyebrow" style={{ marginBottom: 10 }}>
              {group}
            </div>
            <div className="shortcut-list">
              {rows.map(([label, keys]) => (
                <span key={label} style={{ display: "contents" }}>
                  <span>{label}</span>
                  <Keys k={keys} />
                </span>
              ))}
            </div>
          </div>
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

function Shortcuts() {
  const nav = useNavigate();
  useEffect(() => {
    let gAt = 0;
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      const s = ui.get();
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey || s.quickAdd || s.palette) return;
      const key = e.key.toLowerCase();
      if (Date.now() - gAt < 1200 && GO[key]) {
        e.preventDefault();
        gAt = 0;
        nav(GO[key]);
        return;
      }
      if (key === "g") gAt = Date.now();
      else if (key === "n") (e.preventDefault(), openQuickAdd());
      else if (key === "/") (e.preventDefault(), openPalette());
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
              <Route path="*" element={<Today />} />
            </Routes>
          </Suspense>
        </main>
      </div>
      <Overlays />
      <ScrollReset />
      <LaunchActions />
      <Shortcuts />
      <Toaster />
    </BrowserRouter>
  );
}
