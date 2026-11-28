import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { CalendarDays, Home, Layers, LibraryBig, BarChart3, NotebookPen, Settings as Cog, Plus, Search, Menu } from "lucide-react";
import { Composer } from "./components/Composer";
import { Logo, Mark, Modal, Toaster, openPalette, openQuickAdd, ui, useSubjects, useToday, useTopics } from "./components/ui";
import { useStore, settings } from "./lib/store";
import { account, cloudAvailable } from "./lib/sync";
import { pending } from "./lib/schedule";
import Today from "./pages/Today";

const Calendar = lazy(() => import("./pages/Calendar"));
const Library = lazy(() => import("./pages/Library"));
const TopicPage = lazy(() => import("./pages/TopicPage"));
const Stats = lazy(() => import("./pages/Stats"));
const Review = lazy(() => import("./pages/Review"));
const Notula = lazy(() => import("./pages/Notula"));
const SettingsPage = lazy(() => import("./pages/Settings"));
const More = lazy(() => import("./pages/More"));

const NAV = [
  { to: "/", label: "Today", icon: Home, end: true },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/topics", label: "Topics", icon: LibraryBig },
  { to: "/review", label: "Flashcards", icon: Layers },
  { to: "/notula", label: "Notula", icon: NotebookPen },
  { to: "/stats", label: "Progress", icon: BarChart3 },
];

function useTheme() {
  const { theme } = useStore(settings);
  useEffect(() => {
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);
      document.documentElement.dataset.theme = dark ? "dark" : "light";
      document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0c0c0e" : "#f6f5f1");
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
  return n ? <span className="tag today badge">{n}</span> : null;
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
      <button className="btn primary" style={{ justifyContent: "flex-start", marginBottom: 10 }} onClick={openQuickAdd}>
        <Plus size={18} /> Add topics <span style={{ marginLeft: "auto", opacity: 0.6, fontSize: 13 }}>N</span>
      </button>
      <button className="nav-item" style={{ border: 0, background: "none", width: "100%" }} onClick={openPalette}>
        <Search size={19} /> Search <kbd style={{ marginLeft: "auto" }}>Ctrl K</kbd>
      </button>
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
          <Icon size={19} /> {label}
          {to === "/" && <DueBadge />}
        </NavLink>
      ))}
      <div className="grow" />
      <div className="sidebar-foot">
        <SyncPill />
        <NavLink to="/settings" className={({ isActive }) => `nav-item ${isActive ? "active" : ""}`}>
          <Cog size={19} /> Settings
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
        <div className="hstack" style={{ gap: 4 }}>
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
      { key: "add", label: "Add topics", hint: "N", run: openQuickAdd },
      ...NAV.map((n) => ({ key: n.to, label: `Go to ${n.label}`, hint: "", run: () => nav(n.to) })),
      { key: "settings", label: "Go to Settings", hint: "", run: () => nav("/settings") },
    ].filter((a) => !w || a.label.toLowerCase().includes(w));
    const found = w
      ? topics
          .filter((t) => t.title.toLowerCase().includes(w) || t.note.toLowerCase().includes(w))
          .slice(0, 8)
          .map((t) => ({ key: t.id, label: t.title, hint: byId.get(t.subjectId)?.short ?? "", color: byId.get(t.subjectId)?.color, run: () => nav(`/topic/${t.id}`) }))
      : [];
    return [...found, ...actions] as { key: string; label: string; hint: string; color?: string; run: () => void }[];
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
            {r.color ? <span className="dot" style={{ background: r.color }} /> : <Mark size={14} />}
            {r.label}
            {r.hint && <span className="right">{r.hint}</span>}
          </button>
        ))}
        {results.length === 0 && <p className="muted" style={{ padding: "8px 12px" }}>No matches.</p>}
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

function Shortcuts() {
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName);
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
      } else if (!typing && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === "n") {
        e.preventDefault();
        openQuickAdd();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  return null;
}

function Overlays() {
  const s = useStore(ui);
  return (
    <>
      {s.quickAdd && (
        <Modal onClose={() => ui.set((x) => ({ ...x, quickAdd: false }))}>
          <h2 className="section" style={{ margin: "4px 6px 14px" }}>
            Add what you studied
          </h2>
          <Composer autoFocus onDone={() => ui.set((x) => ({ ...x, quickAdd: false }))} />
        </Modal>
      )}
      {s.palette && <Palette onClose={() => ui.set((x) => ({ ...x, palette: false }))} />}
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
              <Route path="/notula" element={<Notula />} />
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
      <Shortcuts />
      <Toaster />
    </BrowserRouter>
  );
}
