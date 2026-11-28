import { useMemo } from "react";
import { useSubjects, useToday, useTopics } from "../components/ui";
import { activityByDay, streak, summary } from "../lib/stats";
import { addDays, fmtShort, fromKey } from "../lib/dates";
import { INTERVALS, isComplete, doneCount, STAGE_COUNT } from "../lib/schedule";

const WEEKS = 20;

export default function Stats() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const { list } = useSubjects();

  const s = useMemo(() => summary(topics, today), [topics, today]);
  const act = useMemo(() => activityByDay(topics), [topics]);
  const heat = useMemo(() => {
    const end = addDays(today, 6 - fromKey(today).getDay());
    const start = addDays(end, -(WEEKS * 7 - 1));
    return Array.from({ length: WEEKS * 7 }, (_, i) => {
      const day = addDays(start, i);
      const a = act.get(day);
      const n = (a?.revised ?? 0) + (a?.studied ?? 0);
      return { day, n, future: day > today };
    });
  }, [act, today]);

  const perSubject = useMemo(
    () =>
      list
        .map((sub) => {
          const ts = topics.filter((t) => t.subjectId === sub.id);
          return {
            sub,
            n: ts.length,
            complete: ts.filter(isComplete).length,
            progress: ts.reduce((a, t) => a + doneCount(t), 0) / Math.max(1, ts.length * STAGE_COUNT),
          };
        })
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n),
    [list, topics],
  );
  const maxN = Math.max(1, ...perSubject.map((x) => x.n));
  const level = (n: number) => (n === 0 ? "" : n < 2 ? "l1" : n < 5 ? "l2" : n < 9 ? "l3" : "l4");

  return (
    <div className="page">
      <h1 className="display">Progress</h1>

      <div className="stats-strip mt">
        <div className="stat">
          <div className="v">{s.studied}</div>
          <div className="k">Topics studied</div>
        </div>
        <div className="stat done">
          <div className="v">{s.revisionsDone}</div>
          <div className="k">Revisions done</div>
        </div>
        <div className="stat">
          <div className="v">{s.completed}</div>
          <div className="k">Finished all 7</div>
        </div>
        <div className="stat overdue">
          <div className="v">{s.overdueNow}</div>
          <div className="k">Overdue now</div>
        </div>
      </div>

      <div className="stats-strip mt-s">
        <div className="stat">
          <div className="v">{streak(topics, today)}</div>
          <div className="k">Day streak</div>
        </div>
        <div className="stat">
          <div className="v">{s.adherence}%</div>
          <div className="k">Of due revisions done</div>
        </div>
        <div className="stat">
          <div className="v">{s.onTimeRate}%</div>
          <div className="k">Done on the day</div>
        </div>
        <div className="stat">
          <div className="v">{s.inProgress}</div>
          <div className="k">Still in the ladder</div>
        </div>
      </div>

      <h2 className="section mt-l">Last {WEEKS} weeks</h2>
      <p className="muted small" style={{ margin: "4px 0 14px" }}>
        Each square is a day: topics studied plus revisions ticked.
      </p>
      <div className="heat" aria-label="Activity heatmap">
        {heat.map((c) => (
          <i
            key={c.day}
            className={level(c.n)}
            style={c.future ? { opacity: 0.25 } : undefined}
            title={`${fmtShort(c.day)}: ${c.n}`}
          />
        ))}
      </div>

      <div className="grid-2 mt-l" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <section>
          <h2 className="section">The ladder</h2>
          <p className="muted small" style={{ margin: "4px 0 16px" }}>
            Of the revisions that have come due, how many you did.
          </p>
          <div className="bars">
            {INTERVALS.map((d, i) => {
              const l = s.ladder[i];
              const p = l.due ? l.done / l.due : 0;
              return (
                <div key={d} className="bar-row">
                  <span>D{d}</span>
                  <span className="b">
                    <i style={{ width: `${p * 100}%`, background: "var(--done)" }} />
                  </span>
                  <span className="muted num" style={{ textAlign: "right" }}>
                    {l.done}/{l.due}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section>
          <h2 className="section">By subject</h2>
          <p className="muted small" style={{ margin: "4px 0 16px" }}>
            Bar length is topics studied; the filled part is revision progress.
          </p>
          <div className="bars">
            {perSubject.length === 0 && <p className="muted">No topics yet.</p>}
            {perSubject.map(({ sub, n, progress }) => (
              <div key={sub.id} className="bar-row">
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{sub.name}</span>
                <span className="b" style={{ width: `${(n / maxN) * 100}%`, minWidth: 18 }}>
                  <i style={{ width: `${progress * 100}%`, background: sub.color }} />
                </span>
                <span className="muted num" style={{ textAlign: "right" }}>
                  {n}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
