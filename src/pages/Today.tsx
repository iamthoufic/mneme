import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowRight, Layers } from "lucide-react";
import { Composer } from "../components/Composer";
import { TopicRow } from "../components/TopicRow";
import { useSubjects, useToday, useTopics } from "../components/ui";
import { db, alive, type Topic } from "../lib/db";
import { addDays, fmtLong, weekday, type DayKey } from "../lib/dates";
import { pending, stages } from "../lib/schedule";
import { seedDemo } from "../lib/repo";
import { streak } from "../lib/stats";

export default function Today() {
  const today = useToday();
  const topics = useTopics();
  const { byId } = useSubjects();
  const [showDone, setShowDone] = useState(true);
  const dueCards = useLiveQuery(async () => (await db.cards.where("due").belowOrEqual(Date.now()).toArray()).filter(alive).length, [today]) ?? 0;

  const v = useMemo(() => {
    const overdue: Topic[] = [];
    const dueToday: Topic[] = [];
    const doneToday: Topic[] = [];
    let doneStagesToday = 0;
    for (const t of topics ?? []) {
      const p = pending(t, today);
      const st = stages(t, today);
      const d = st.filter((s) => s.doneOn === today).length;
      doneStagesToday += d;
      if (p.some((s) => s.status === "overdue")) overdue.push(t);
      else if (p.length) dueToday.push(t);
      else if (d) doneToday.push(t);
    }
    // most overdue first
    const lateness = (t: Topic) => Math.max(...pending(t, today).map((s) => s.late));
    overdue.sort((a, b) => lateness(b) - lateness(a));
    const week: { day: DayKey; n: number }[] = [];
    for (let i = 1; i <= 7; i++) {
      const day = addDays(today, i);
      week.push({ day, n: (topics ?? []).reduce((acc, t) => acc + stages(t, today).filter((s) => s.due === day && !s.doneOn).length, 0) });
    }
    const open = overdue.length + dueToday.length;
    return { overdue, dueToday, doneToday, doneStagesToday, open, total: open + doneToday.length, week, streak: streak(topics ?? [], today) };
  }, [topics, today]);

  if (!topics) return null;
  const pct = v.total ? Math.round((v.doneToday.length / v.total) * 100) : 0;

  return (
    <div className="page fill">
      <header className="between" style={{ alignItems: "flex-end" }}>
        <div>
          <div className="sub">{fmtLong(today)}</div>
          <h1 className="display" style={{ marginTop: 6 }}>
            {v.open === 0 && v.total > 0 ? "All revised." : "Today"}
          </h1>
        </div>
        {v.total > 0 && (
          <div style={{ minWidth: 220, flex: "0 1 320px" }} aria-label={`${v.doneToday.length} of ${v.total} topics revised`}>
            <div className="between" style={{ alignItems: "flex-end", marginBottom: 10 }}>
              <span className="big-frac">
                {v.doneToday.length}
                <small style={{ marginLeft: 6 }}>of {v.total}</small>
              </span>
              <span className="small muted" style={{ fontWeight: 650, textAlign: "right" }}>
                topics revised
                <br />
                <strong className="num" style={{ color: pct === 100 ? "var(--done)" : "var(--text)" }}>{pct}%</strong>
              </span>
            </div>
            <div className="segbar">
              {Array.from({ length: Math.min(v.total, 40) }, (_, i) => (
                <i key={i} className={i < Math.round((v.doneToday.length / v.total) * Math.min(v.total, 40)) ? "on" : ""} />
              ))}
            </div>
          </div>
        )}
      </header>

      <div className="mt desktop-only">
        <Composer />
      </div>

      <div className="tiles mt">
        <div className="tile overdue">
          <div className="v">{v.overdue.length}</div>
          <div className="k">Overdue</div>
        </div>
        <div className="tile today">
          <div className="v">{v.dueToday.length}</div>
          <div className="k">Due today</div>
        </div>
        <div className="tile done">
          <div className="v">{v.doneToday.length}</div>
          <div className="k">Revised today</div>
        </div>
        <div className="tile">
          <div className="v">
            {v.streak}
            <span className="of">{v.streak === 1 ? "day" : "days"}</span>
          </div>
          <div className="k">Streak</div>
        </div>
      </div>

      <div className="grid-2 today-body fill-body">
        <section className="task-scroll">
          {topics.length === 0 ? (
            <div className="empty">
              <strong>Add the first topic you studied today.</strong>
              Mneme schedules seven revisions for it: today, then day 1, 3, 7, 14, 30 and 60. Miss one and it waits for you as
              overdue; the later dates never move.
              <div className="hstack mt">
                <button className="btn" onClick={() => seedDemo(today)}>
                  Try with sample topics
                </button>
              </div>
            </div>
          ) : (
            <>
              {v.overdue.length > 0 && (
                <>
                  <div className="group-head">
                    <h2 className="section" style={{ color: "var(--overdue)" }}>
                      Overdue <span className="count">{v.overdue.length}</span>
                    </h2>
                  </div>
                  <div className="list">
                    {v.overdue.map((t) => (
                      <TopicRow key={t.id} topic={t} subject={byId.get(t.subjectId)} today={today} mode="due" />
                    ))}
                  </div>
                </>
              )}

              <div className="group-head">
                <h2 className="section">
                  Due today <span className="count">{v.dueToday.length}</span>
                </h2>
              </div>
              {v.dueToday.length ? (
                <div className="list">
                  {v.dueToday.map((t) => (
                    <TopicRow key={t.id} topic={t} subject={byId.get(t.subjectId)} today={today} mode="due" />
                  ))}
                </div>
              ) : (
                <p className="muted" style={{ margin: "4px 14px" }}>
                  {v.overdue.length ? "Nothing new today. Clear the overdue list above." : "Nothing left for today."}
                </p>
              )}

              {v.doneToday.length > 0 && (
                <>
                  <div className="group-head">
                    <h2 className="section">
                      Revised today <span className="count">{v.doneToday.length}</span>
                    </h2>
                    <button className="btn ghost sm" onClick={() => setShowDone((s) => !s)}>
                      {showDone ? "Hide" : "Show"}
                    </button>
                  </div>
                  {showDone && (
                    <div className="list">
                      {v.doneToday.map((t) => (
                        <TopicRow key={t.id} topic={t} subject={byId.get(t.subjectId)} today={today} mode="doneToday" />
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </section>

        <aside className="stack today-aside" style={{ gap: 28 }}>
          <div>
            <div className="between" style={{ marginBottom: 12 }}>
              <h2 className="section">Next 7 days</h2>
              <Link to="/calendar" className="btn ghost sm">
                Calendar <ArrowRight size={15} />
              </Link>
            </div>
            <div className="week">
              {v.week.map((d) => (
                <Link key={d.day} to={`/calendar?d=${d.day}`} title={`${d.n} revisions`}>
                  <div className="wd">{weekday(d.day)}</div>
                  <div className={`n ${d.n ? "" : "zero"}`}>{d.n}</div>
                </Link>
              ))}
            </div>
          </div>

          <Link to="/review" className="panel" style={{ display: "block" }}>
            <div className="between">
              <span className="hstack" style={{ fontWeight: 700 }}>
                <Layers size={18} /> Flashcards
              </span>
              <ArrowRight size={16} className="muted" />
            </div>
            <div className="display" style={{ fontSize: 40, marginTop: 14 }}>
              {dueCards}
            </div>
            <div className="muted small" style={{ fontWeight: 600 }}>
              {dueCards ? "cards ready to review" : "No cards due. Add some from any topic."}
            </div>
          </Link>
        </aside>
      </div>
    </div>
  );
}
