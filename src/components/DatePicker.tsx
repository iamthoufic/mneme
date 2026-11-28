import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { addDays, fmtMonth, fromKey, monthGrid, todayKey, type DayKey } from "../lib/dates";

const WD = ["S", "M", "T", "W", "T", "F", "S"];

/** A chip that opens a small month calendar. Future days can be blocked with `max`. */
export function DatePicker({
  value,
  onChange,
  max,
  children,
  quick = true,
}: {
  value: DayKey;
  onChange: (d: DayKey) => void;
  max?: DayKey;
  children: ReactNode;
  quick?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState(() => ({ y: fromKey(value).getFullYear(), m: fromKey(value).getMonth() }));
  const box = useRef<HTMLDivElement>(null);
  const today = todayKey();

  useEffect(() => {
    if (!open) return;
    setCur({ y: fromKey(value).getFullYear(), m: fromKey(value).getMonth() });
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open, value]);

  const move = (n: number) => setCur(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
  const pick = (d: DayKey) => {
    onChange(d);
    setOpen(false);
  };
  const nextFirst = cur.m === 11 ? `${cur.y + 1}-01-01` : `${cur.y}-${String(cur.m + 2).padStart(2, "0")}-01`;
  const nextBlocked = !!max && nextFirst > max;

  return (
    <div ref={box} style={{ position: "relative" }}>
      <button type="button" className={`chip ${value !== today ? "on" : ""}`} onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open}>
        {children}
      </button>
      {open && (
        <div className="popover dp" style={{ top: 42, left: 0 }} role="dialog" aria-label="Choose date">
          <div className="dp-head">
            <button type="button" className="btn ghost sm icon" onClick={() => move(-1)} aria-label="Previous month">
              <ChevronLeft size={16} />
            </button>
            <strong>{fmtMonth(cur.y, cur.m)}</strong>
            <button type="button" className="btn ghost sm icon" onClick={() => move(1)} disabled={nextBlocked} aria-label="Next month">
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="dp-grid">
            {WD.map((w, i) => (
              <span key={i} className="wd">
                {w}
              </span>
            ))}
            {monthGrid(cur.y, cur.m).map((d) => (
              <button
                key={d}
                type="button"
                disabled={!!max && d > max}
                className={`${fromKey(d).getMonth() !== cur.m ? "out" : ""} ${d === today ? "today" : ""} ${d === value ? "sel" : ""}`}
                onClick={() => pick(d)}
              >
                {fromKey(d).getDate()}
              </button>
            ))}
          </div>
          {quick && (
            <div className="dp-quick">
              <button type="button" className="chip" onClick={() => pick(today)}>
                Today
              </button>
              <button type="button" className="chip" onClick={() => pick(addDays(today, -1))}>
                Yesterday
              </button>
              <button type="button" className="chip" onClick={() => pick(addDays(today, -2))}>
                2 days ago
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
