import { Link } from "react-router-dom";
import { openShortcuts } from "../components/ui";
import { ChevronRight } from "lucide-react";
import { ICards, IKeys, INotes, IProgress, ISettings } from "../components/icons";

const ITEMS = [
  { to: "/review", label: "Flashcards", sub: "Active recall with FSRS", icon: ICards },
  { to: "/notes", label: "Daily notes", sub: "A page for every day", icon: INotes },
  { to: "/stats", label: "Progress", sub: "What you studied, revised and finished", icon: IProgress },
  { to: "/settings", label: "Settings", sub: "Sync, reminders, AI, subjects, backup", icon: ISettings },
];

export default function More() {
  return (
    <div className="page narrow">
      <h1 className="display">More</h1>
      <div className="list mt">
        {ITEMS.map(({ to, label, sub, icon: Icon }) => (
          <Link key={to} to={to} className="row">
            <span className="ico-tile" style={{width:40,height:40}}><Icon size={21} /></span>
            <div>
              <div className="title">{label}</div>
              <div className="meta">{sub}</div>
            </div>
            <ChevronRight size={18} className="muted" />
          </Link>
        ))}
      </div>
      <button className="row mt" style={{ width: "100%", background: "none", textAlign: "left", font: "inherit", color: "inherit" }} onClick={openShortcuts}>
        <span className="ico-tile" style={{width:40,height:40}}><IKeys size={21} /></span>
        <div>
          <div className="title">Shortcuts & gestures</div>
          <div className="meta">Keyboard keys, swipe between days, home-screen actions</div>
        </div>
        <ChevronRight size={18} className="muted" />
      </button>
    </div>
  );
}
