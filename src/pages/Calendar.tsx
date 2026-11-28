import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, Download } from "lucide-react";
import { useSubjects, useToday, useTopics, Check, SubjectTag } from "../components/ui";
import { fmtLong, fmtMonth, fromKey, toKey, addDays, relative, type DayKey } from "../lib/dates";
import { stages, type Stage } from "../lib/schedule";
import { setStageDone } from "../lib/repo";
import { download, exportIcs } from "../lib/tasks";
import type { Topic } from "../lib/db";

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function Calendar() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const { byId } = useSubjects();
  const [params, setParams] = useSearchParams();
  const selected = params.get("d") ?? today;
  const [cursor, setCursor] = useState(() => {
    const d = fromKey(selected);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  // index every revision by its original due day
  const byDay = useMemo(() => {
    const m = new Map<DayKey, { topic: Topic; stage: Stage }[]>();
    const studied = new Map<DayKey, Topic[]>();
    for (const t of topics) {
      for (const s of stages(t, today)) {
        const l = m.get(s.due) ?? [];
        l.push({ topic: t, stage: s });
        m.set(s.due, l);
      }
      studied.set(t.studiedOn, [...(studied.get(t.studiedOn) ?? []), t]);
    }
    return { m, studied };
  }, [topics, today]);

  const cells = useMemo(() => {
    const first = new Date(cursor.y, cursor.m, 1);
    const start = addDays(toKey(first), -first.getDay());
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [cursor]);

  const move = (n: number) => setCursor(({ y, m }) => ({ y: m + n < 0 ? y - 1 : m + n > 11 ? y + 1 : y, m: (m + n + 12) % 12 }));
  const items = byDay.m.get(selected) ?? [];
  const studied = byDay.studied.get(selected) ?? [];

  return (
    <div className="page">
      <header className="between">
        <h1 className="display">{fmtMonth(cursor.y, cursor.m)}</h1>
        <div className="hstack">
          <button className="btn icon" onClick={() => move(-1)} aria-label="Previous month">
            <ChevronLeft size={18} />
          </button>
          <button
            className="btn"
            onClick={() => {
              const d = fromKey(today);
              setCursor({ y: d.getFullYear(), m: d.getMonth() });
              setParams({});
            }}
          >
            Today
          </button>
          <button className="btn icon" onClick={() => move(1)} aria-label="Next month">
            <ChevronRight size={18} />
          </button>
          <button className="btn ghost" onClick={async () => download(await exportIcs(), "mneme-revisions.ics")} title="Add upcoming revisions to Google Calendar">
            <Download size={16} /> .ics
          </button>
        </div>
      </header>

      <div className="grid-2 mt">
        <div className="cal" role="grid">
          {WD.map((d) => (
            <div key={d} className="h">
              {d}
            </div>
          ))}
          {cells.map((day) => {
            const list = byDay.m.get(day) ?? [];
            const done = list.filter((x) => x.stage.status === "done").length;
            const over = list.filter((x) => x.stage.status === "overdue").length;
            const open = list.length - done - over;
            const isOut = fromKey(day).getMonth() !== cursor.m;
            const st = byDay.studied.get(day)?.length ?? 0;
            return (
              <button
                key={day}
                className={`${isOut ? "out" : ""} ${day === selected ? "sel" : ""} ${day === today ? "is-today" : ""}`}
                onClick={() => setParams({ d: day })}
                aria-label={`${fmtLong(day)}: ${list.length} revisions`}
              >
                <span className="d">{fromKey(day).getDate()}</span>
                {over > 0 && <span className="pill o">{over} missed</span>}
                {open > 0 && <span className={`pill ${day === today ? "t" : "p"}`}>{open} due</span>}
                {done > 0 && <span className="pill d2">{done} done</span>}
                {st > 0 && <span className="pill s">+{st} new</span>}
              </button>
            );
          })}
        </div>

        <aside>
          <div className="sub">{relative(selected, today).replace(/^./, (c) => c.toUpperCase())}</div>
          <h2 className="display" style={{ fontSize: 30, marginTop: 4 }}>
            {fmtLong(selected)}
          </h2>
          <div className="list mt">
            {items.length === 0 && <p className="muted">No revisions scheduled.</p>}
            {items
              .sort((a, b) => a.stage.index - b.stage.index)
              .map(({ topic, stage }) => (
                <Link key={topic.id + stage.index} to={`/topic/${topic.id}`} className={`row ${stage.doneOn ? "is-done" : ""}`} style={{ padding: "10px 8px" }}>
                  <Check
                    on={!!stage.doneOn}
                    tone={stage.status}
                    label={`Toggle ${stage.label} for ${topic.title}`}
                    onClick={() => setStageDone(topic.id, stage.index, !stage.doneOn, today)}
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="title" style={{ fontSize: 16 }}>
                      {topic.title}
                    </div>
                    <div className="meta">
                      <SubjectTag subject={byId.get(topic.subjectId)} />
                    </div>
                  </div>
                  <span className={`tag ${stage.status === "upcoming" ? "" : stage.status}`}>{stage.label}</span>
                </Link>
              ))}
          </div>
          {studied.length > 0 && (
            <>
              <div className="date-head" style={{ marginLeft: 8 }}>
                Studied this day
              </div>
              {studied.map((t) => (
                <Link key={t.id} to={`/topic/${t.id}`} className="menu-item">
                  <span className="dot" style={{ background: byId.get(t.subjectId)?.color }} />
                  {t.title}
                </Link>
              ))}
            </>
          )}
        </aside>
      </div>
    </div>
  );
}
