import { Link } from "react-router-dom";
import { BarChart3, ChevronRight, Layers, NotebookPen, Settings } from "lucide-react";

const ITEMS = [
  { to: "/review", label: "Flashcards", sub: "Active recall with FSRS", icon: Layers },
  { to: "/notula", label: "Notula", sub: "A page for every day", icon: NotebookPen },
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
    </div>
  );
}
