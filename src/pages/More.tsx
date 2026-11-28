import { Link } from "react-router-dom";
import { openShortcuts } from "../components/ui";
import { BarChart3, ChevronRight, Keyboard, Layers, NotebookPen, Settings } from "lucide-react";

const ITEMS = [
  { to: "/review", label: "Flashcards", sub: "Active recall with FSRS", icon: Layers },
  { to: "/notes", label: "Daily notes", sub: "A page for every day", icon: NotebookPen },
  { to: "/stats", label: "Progress", sub: "What you studied, revised and finished", icon: BarChart3 },
  { to: "/settings", label: "Settings", sub: "Sync, reminders, AI, subjects, backup", icon: Settings },
];

export default function More() {
  return (
    <div className="page narrow">
      <h1 className="display">More</h1>
      <div className="list mt">
        {ITEMS.map(({ to, label, sub, icon: Icon }) => (
          <Link key={to} to={to} className="row">
            <Icon size={22} />
            <div>
              <div className="title">{label}</div>
              <div className="meta">{sub}</div>
            </div>
            <ChevronRight size={18} className="muted" />
          </Link>
        ))}
      </div>
      <button className="row mt" style={{ width: "100%", background: "none", textAlign: "left", font: "inherit", color: "inherit" }} onClick={openShortcuts}>
        <Keyboard size={22} />
        <div>
          <div className="title">Shortcuts & gestures</div>
          <div className="meta">Keyboard keys, swipe between days, home-screen actions</div>
        </div>
        <ChevronRight size={18} className="muted" />
      </button>
    </div>
  );
}
