import { useEffect, useMemo, useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useSubjects, useToday, useTopics, Check, SubjectTag } from "../components/ui";
import { addDays, fmtLong, fmtMonth, fmtShort, fromKey, monthGrid, relative, weekOf, weekday, type DayKey } from "../lib/dates";
import { stages, type Stage } from "../lib/schedule";
import { setStageDone } from "../lib/repo";
import { download, exportIcs } from "../lib/tasks";
import type { Subject, Topic } from "../lib/db";

type View = "day" | "week" | "month";
type Item = { topic: Topic; stage: Stage };
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function useIndex(topics: Topic[], today: DayKey) {
  return useMemo(() => {
    const due = new Map<DayKey, Item[]>();
    const studied = new Map<DayKey, Topic[]>();
    for (const t of topics) {
      for (const s of stages(t, today)) due.set(s.due, [...(due.get(s.due) ?? []), { topic: t, stage: s }]);
      studied.set(t.studiedOn, [...(studied.get(t.studiedOn) ?? []), t]);
    }
    for (const l of due.values()) l.sort((a, b) => a.stage.index - b.stage.index);
    return { due, studied };
  }, [topics, today]);
}

function ItemRow({ it, subject, today, compact }: { it: Item; subject?: Subject; today: DayKey; compact?: boolean }) {
  const { topic, stage } = it;
  return (
    <Link to={`/topic/${topic.id}`} className={`row ${stage.doneOn ? "is-done" : ""}`} style={{ padding: compact ? "10px 8px" : undefined }}>
      <Check on={!!stage.doneOn} tone={stage.status} label={`Toggle ${stage.label} for ${topic.title}`} onClick={() => setStageDone(topic.id, stage.index, !stage.doneOn, today)} />
      <div style={{ minWidth: 0 }}>
        <div className="title" style={{ fontSize: compact ? 16 : 18 }}>
          {topic.title}
        </div>
        <div className="meta">
          <SubjectTag subject={subject} />
          {stage.status === "overdue" && <span style={{ color: "var(--overdue)", fontWeight: 700 }}>{stage.late}d late</span>}
        </div>
      </div>
      <span className={`tag ${stage.status === "upcoming" ? "" : stage.status}`}>{stage.label}</span>
    </Link>
  );
}

export default function Calendar() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const { byId } = useSubjects();
  const [params, setParams] = useSearchParams();
  const view = (params.get("v") as View) || "month";
  const sel = params.get("d") ?? today;
  const idx = useIndex(topics, today);

  const set = (patch: { v?: View; d?: DayKey }) => {
    const next = new URLSearchParams(params);
    if (patch.v) next.set("v", patch.v);
    if (patch.d) next.set("d", patch.d);
    setParams(next, { replace: true });
  };

  const step = (n: number) => {
    if (view === "day") return set({ d: addDays(sel, n) });
    if (view === "week") return set({ d: addDays(sel, 7 * n) });
    const d = fromKey(sel);
    const target = new Date(d.getFullYear(), d.getMonth() + n, 1);
    const last = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
    target.setDate(Math.min(d.getDate(), last));
    set({ d: `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, "0")}-${String(target.getDate()).padStart(2, "0")}` });
  };

  // keyboard: arrows move, T today, D/W/M switch view
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "ArrowLeft") step(-1);
      else if (e.key === "ArrowRight") step(1);
      else if (view === "month" && e.key === "ArrowUp") set({ d: addDays(sel, -7) });
      else if (view === "month" && e.key === "ArrowDown") set({ d: addDays(sel, 7) });
      else if (e.key.toLowerCase() === "t") set({ d: today });
      else if (["d", "w", "m"].includes(e.key.toLowerCase())) set({ v: ({ d: "day", w: "week", m: "month" } as const)[e.key.toLowerCase() as "d"] });
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  // swipe left/right on touch screens
  const touch = useRef<{ x: number; y: number } | null>(null);
  const swipe = {
    onTouchStart: (e: React.TouchEvent) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }),
    onTouchEnd: (e: React.TouchEvent) => {
      const s = touch.current;
      touch.current = null;
      if (!s) return;
      const dx = e.changedTouches[0].clientX - s.x;
      const dy = e.changedTouches[0].clientY - s.y;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    },
  };

  const d = fromKey(sel);
  const title =
    view === "month"
      ? fmtMonth(d.getFullYear(), d.getMonth())
      : view === "week"
        ? (() => {
            const w = weekOf(sel);
            return `${fmtShort(w[0])} – ${fmtShort(w[6])}`;
          })()
        : fmtLong(sel);

  return (
    <div className="page fill cal-page" style={{ maxWidth: 1240 }}>
      <header className="between" style={{ marginBottom: 18 }}>
        <h1 className="display" style={{ fontSize: view === "day" ? "clamp(30px, 4vw, 48px)" : undefined }}>
          {title}
        </h1>
        <div className="hstack">
          <div className="seg" role="tablist" aria-label="View">
            {(["day", "week", "month"] as View[]).map((v) => (
              <button key={v} role="tab" aria-selected={view === v} className={view === v ? "on" : ""} onClick={() => set({ v })}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
          </div>
          <div className="hstack" style={{ gap: 4 }}>
            <button className="btn icon" onClick={() => step(-1)} aria-label="Previous">
              <ChevronLeft size={18} />
            </button>
            <button className="btn" onClick={() => set({ d: today })}>
              Today
            </button>
            <button className="btn icon" onClick={() => step(1)} aria-label="Next">
              <ChevronRight size={18} />
            </button>
          </div>
          <button className="btn ghost desktop-only" onClick={async () => download(await exportIcs(), "mneme-revisions.ics")} title="Add upcoming revisions to Google Calendar">
            <Download size={16} /> .ics
          </button>
        </div>
      </header>

      <div className="fill-body" {...swipe}>
        {view === "month" && <MonthView sel={sel} today={today} idx={idx} byId={byId} onPick={(day) => set({ d: day })} onOpen={(day) => set({ d: day, v: "day" })} />}
        {view === "week" && <WeekView sel={sel} today={today} idx={idx} byId={byId} onOpen={(day) => set({ d: day, v: "day" })} />}
        {view === "day" && (
          <div className="scroll-y" style={{ height: "100%", maxWidth: 820 }}>
            <DayList day={sel} today={today} idx={idx} byId={byId} />
          </div>
        )}
      </div>
    </div>
  );
}

type Idx = ReturnType<typeof useIndex>;

function MonthView({ sel, today, idx, byId, onPick, onOpen }: { sel: DayKey; today: DayKey; idx: Idx; byId: Map<string, Subject>; onPick: (d: DayKey) => void; onOpen: (d: DayKey) => void }) {
  const d = fromKey(sel);
  const cells = monthGrid(d.getFullYear(), d.getMonth());
  return (
    <div className="cal-wrap" style={{ height: "100%" }}>
      <div className="cal-month">
        <div className="cal" role="grid" style={{ "--rows": cells.length / 7 } as React.CSSProperties}>
          {WD.map((w, i) => (
            <div key={w} className={`h ${i === 0 || i === 6 ? "we" : ""} ${i === fromKey(today).getDay() ? "now" : ""}`}>
              {w}
            </div>
          ))}
          {cells.map((day) => {
            const list = idx.due.get(day) ?? [];
            const done = list.filter((x) => x.stage.doneOn).length;
            const over = list.filter((x) => x.stage.status === "overdue").length;
            const open = list.length - done - over;
            const isNew = (idx.studied.get(day)?.length ?? 0) > 0;
            const out = fromKey(day).getMonth() !== d.getMonth();
            // one number per day, coloured by what needs attention most
            const tone = over ? "o" : open && day === today ? "t" : open ? "" : done ? "dn" : "";
            const label = over ? `${over} missed` : open ? `${open} due` : done ? `${done} done` : "";
            return (
              <button
                key={day}
                className={`cell-d ${out ? "out" : ""} ${day === sel ? "sel" : ""} ${day === today ? "is-today" : ""}`}
                onClick={() => onPick(day)}
                onDoubleClick={() => onOpen(day)}
                aria-label={`${fmtLong(day)}: ${list.length} revisions${over ? `, ${over} missed` : ""}`}
              >
                <span className="cell-top">
                  <span>
                    <span className="d" style={{ display: "inline-grid" }}>{fromKey(day).getDate()}</span>
                    {isNew && <span className="newdot" title="New topic studied" />}
                  </span>
                  {list.length > 0 && <span className={`cnt ${tone}`}>{list.length}</span>}
                </span>
                {list.length > 0 && (
                  <span className="daybar" title={label}>
                    {done > 0 && <b className="dn" style={{ flex: done }} />}
                    {over > 0 && <b className="o" style={{ flex: over }} />}
                    {open > 0 && <b className={day === today ? "t" : "p"} style={{ flex: open }} />}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="cal-legend" aria-hidden>
          <span><i style={{ background: "var(--done-fill)" }} /> Done</span>
          <span><i style={{ background: "var(--overdue-fill)" }} /> Missed</span>
          <span><i style={{ background: "var(--today-fill)" }} /> Due today</span>
          <span><i style={{ background: "var(--line-strong)" }} /> Upcoming</span>
          <span><span className="newdot" style={{ margin: 0, border: "1.5px solid var(--muted)", width: 7, height: 7, borderRadius: "50%" }} /> New topic</span>
        </div>
      </div>

      <aside className="cal-panel">
        <div className="panel-head">
          <div className="eyebrow">{relative(sel, today)}</div>
          <h2 className="display" style={{ fontSize: 26, marginTop: 6, letterSpacing: "-0.035em" }}>
            {weekday(sel, false)}, {fromKey(sel).getDate()} {fmtMonth(fromKey(sel).getFullYear(), fromKey(sel).getMonth()).split(" ")[0]}
          </h2>
        </div>
        <div className="panel-body">
          <DayList day={sel} today={today} idx={idx} byId={byId} compact />
        </div>
      </aside>
    </div>
  );
}

function WeekView({ sel, today, idx, byId, onOpen }: { sel: DayKey; today: DayKey; idx: Idx; byId: Map<string, Subject>; onOpen: (d: DayKey) => void }) {
  return (
    <div className="week-grid">
      {weekOf(sel).map((day) => {
        const list = idx.due.get(day) ?? [];
        const st = idx.studied.get(day) ?? [];
        return (
          <section key={day} className={`wcol ${day === today ? "is-today" : ""}`}>
            <header onClick={() => onOpen(day)} title="Open day">
              <span className="eyebrow">{weekday(day)}</span>
              <span className="n">{fromKey(day).getDate()}</span>
            </header>
            <div className="items">
              {list.length === 0 && st.length === 0 && <span className="muted small" style={{ padding: 6 }}>Free</span>}
              {list.map(({ topic, stage }) => (
                <Link
                  key={topic.id + stage.index}
                  to={`/topic/${topic.id}`}
                  className={`wchip ${stage.doneOn ? "done" : ""} ${stage.status}`}
                  style={{ "--c": byId.get(topic.subjectId)?.color } as React.CSSProperties}
                >
                  <span>{topic.title}</span>
                  <span className="lv">{stage.label}</span>
                </Link>
              ))}
              {st.map((t) => (
                <Link key={t.id} to={`/topic/${t.id}`} className="wchip" style={{ "--c": byId.get(t.subjectId)?.color, background: "transparent", border: "1px dashed var(--line-strong)", borderLeftWidth: 3 } as React.CSSProperties}>
                  <span>{t.title}</span>
                  <span className="lv">new</span>
                </Link>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

function DayList({ day, today, idx, byId, compact }: { day: DayKey; today: DayKey; idx: Idx; byId: Map<string, Subject>; compact?: boolean }) {
  const list = idx.due.get(day) ?? [];
  const studied = idx.studied.get(day) ?? [];
  const groups: [string, Item[]][] = [
    ["Missed", list.filter((x) => x.stage.status === "overdue")],
    [day === today ? "Due today" : day > today ? "Scheduled" : "Due", list.filter((x) => x.stage.status === "today" || x.stage.status === "upcoming")],
    ["Done", list.filter((x) => x.stage.doneOn)],
  ];
  if (!list.length && !studied.length) return <p className="muted" style={{ marginTop: 8 }}>Nothing scheduled. A free day.</p>;
  return (
    <div className="stack" style={{ gap: 4 }}>
      {groups
        .filter(([, l]) => l.length)
        .map(([label, l]) => (
          <section key={label}>
            <div className="date-head" style={{ paddingLeft: 8 }}>
              {label} · {l.length}
            </div>
            <div className="list">
              {l.map((it) => (
                <ItemRow key={it.topic.id + it.stage.index} it={it} subject={byId.get(it.topic.subjectId)} today={today} compact={compact} />
              ))}
            </div>
          </section>
        ))}
      {studied.length > 0 && (
        <section>
          <div className="date-head" style={{ paddingLeft: 8 }}>
            Studied this day · {studied.length}
          </div>
          {studied.map((t) => (
            <Link key={t.id} to={`/topic/${t.id}`} className="menu-item">
              <span className="dot" style={{ background: byId.get(t.subjectId)?.color }} />
              {t.title}
            </Link>
          ))}
        </section>
      )}
    </div>
  );
}
