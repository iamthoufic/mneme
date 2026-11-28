import { useMemo, useState } from "react";
import { useSubjects, useToday, useTopics } from "../components/ui";
import { activityByDay, streak, summary } from "../lib/stats";
import { addDays, fmtShort, fromKey, MONTH_SHORT } from "../lib/dates";
import { INTERVALS, isComplete, doneCount, STAGE_COUNT } from "../lib/schedule";

const RANGES = { "1M": 5, "3M": 13, "6M": 26, "1Y": 53 } as const;
type Range = keyof typeof RANGES;
type Tip = { x: number; y: number; text: string } | null;

export default function Stats() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const { list } = useSubjects();
  const [range, setRange] = useState<Range>("6M");
  const [mode, setMode] = useState<"days" | "weeks">("days");
  const [tip, setTip] = useState<Tip>(null);

  const s = useMemo(() => summary(topics, today), [topics, today]);
  const act = useMemo(() => activityByDay(topics), [topics]);
  const weeks = RANGES[range];

  // columns of 7 days (Sun–Sat), ending with the current week
  const cols = useMemo(() => {
    const end = addDays(today, 6 - fromKey(today).getDay());
    const start = addDays(end, -(weeks * 7 - 1));
    return Array.from({ length: weeks }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const day = addDays(start, w * 7 + d);
        const a = act.get(day);
        return { day, revised: a?.revised ?? 0, studied: a?.studied ?? 0, future: day > today };
      }),
    );
  }, [act, today, weeks]);

  const total = cols.flat().reduce((n, c) => n + c.revised + c.studied, 0);
  const max = Math.max(1, ...cols.flat().map((c) => c.revised + c.studied));
  const level = (n: number) => (n === 0 ? "" : n <= max * 0.25 ? "l1" : n <= max * 0.5 ? "l2" : n <= max * 0.75 ? "l3" : "l4");
  const weekTotals = cols.map((c) => ({ start: c[0].day, revised: c.reduce((n, x) => n + x.revised, 0), studied: c.reduce((n, x) => n + x.studied, 0) }));
  const wMax = Math.max(1, ...weekTotals.map((w) => w.revised + w.studied));

  const perSubject = useMemo(
    () =>
      list
        .map((sub) => {
          const ts = topics.filter((t) => t.subjectId === sub.id);
          return { sub, n: ts.length, complete: ts.filter(isComplete).length, progress: ts.reduce((a, t) => a + doneCount(t), 0) / Math.max(1, ts.length * STAGE_COUNT) };
        })
        .filter((x) => x.n > 0)
        .sort((a, b) => b.n - a.n),
    [list, topics],
  );

  const showTip = (e: React.MouseEvent, text: string) => {
    const r = (e.target as HTMLElement).getBoundingClientRect();
    setTip({ x: r.left + r.width / 2, y: r.top, text });
  };

  const dueSoFar = s.ladder.reduce((n, l) => n + l.due, 0);

  return (
    <div className="page">
      <h1 className="display">Progress</h1>

      <div className="tiles mt two-rows">
        <Tile v={s.studied} k="Topics studied" />
        <Tile v={s.revisionsDone} of={dueSoFar} k="Revisions done" tone="done" />
        <Tile v={s.completed} of={s.studied} k="Finished all 7" />
        <Tile v={s.overdueNow} k="Overdue now" tone="overdue" />
      </div>
      <div className="tiles mt-s two-rows">
        <Tile v={streak(topics, today)} unit="days" k="Current streak" />
        <Tile v={s.adherence} unit="%" k="Of due revisions done" bar={s.adherence / 100} />
        <Tile v={s.onTimeRate} unit="%" k="Done on the day" bar={s.onTimeRate / 100} />
        <Tile v={s.inProgress} k="Still in the ladder" />
      </div>

      <section className="panel mt-l">
        <div className="between" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="section">Activity</h2>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              <strong className="num" style={{ color: "var(--text)" }}>{total}</strong> topics studied and revisions ticked in the last {range === "1Y" ? "year" : range.replace("M", range === "1M" ? " month" : " months")}
            </p>
          </div>
          <div className="hstack">
            <div className="seg" aria-label="Group by">
              {(["days", "weeks"] as const).map((m) => (
                <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>
                  {m === "days" ? "Days" : "Weeks"}
                </button>
              ))}
            </div>
            <div className="seg" aria-label="Range">
              {(Object.keys(RANGES) as Range[]).map((r) => (
                <button key={r} className={range === r ? "on" : ""} onClick={() => setRange(r)}>
                  {r}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mode === "days" ? (
          <>
            <div className="heat-wrap">
              <div className="heat-grid">
                <span />
                <div className="heat-months" style={{ gridTemplateColumns: `repeat(${weeks}, 13px)` }}>
                  {cols.map((c, i) => {
                    const first = c.find((x) => fromKey(x.day).getDate() === 1) ?? (i === 0 ? c[0] : undefined);
                    return <span key={i}>{first ? MONTH_SHORT[fromKey(first.day).getMonth()] : ""}</span>;
                  })}
                </div>
                <div className="heat-days">
                  {["", "Mon", "", "Wed", "", "Fri", ""].map((d, i) => (
                    <span key={i}>{d}</span>
                  ))}
                </div>
                <div className="heat" onMouseLeave={() => setTip(null)}>
                  {cols.flat().map((c) => (
                    <i
                      key={c.day}
                      className={`${level(c.revised + c.studied)} ${c.future ? "fut" : ""}`}
                      onMouseEnter={(e) =>
                        showTip(e, c.future ? fmtShort(c.day) : `${c.revised} revised · ${c.studied} new · ${fmtShort(c.day, true)}`)
                      }
                    />
                  ))}
                </div>
              </div>
            </div>
            <div className="between mt-s">
              <span className="muted small">Hover a square for details</span>
              <span className="legend">
                Less
                {["var(--heat-0)", "var(--heat-1)", "var(--heat-2)", "var(--heat-3)", "var(--heat-4)"].map((c) => (
                  <i key={c} style={{ background: c }} />
                ))}
                More
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="wbars" onMouseLeave={() => setTip(null)}>
              {weekTotals.map((w) => (
                <div
                  key={w.start}
                  className="wb"
                  onMouseEnter={(e) => showTip(e, `Week of ${fmtShort(w.start)}: ${w.revised} revised · ${w.studied} new`)}
                >
                  <b style={{ height: `${(w.revised / wMax) * 100}%`, background: "var(--done-fill)" }} />
                  <b style={{ height: `${(w.studied / wMax) * 100}%`, background: "var(--text-2)" }} />
                </div>
              ))}
            </div>
            <div className="wlabels">
              {weekTotals.map((w, i) => (
                <span key={w.start}>{i % Math.ceil(weeks / 8) === 0 ? fmtShort(w.start) : ""}</span>
              ))}
            </div>
            <div className="legend mt-s">
              <i style={{ background: "var(--done-fill)" }} /> Revised <span style={{ width: 10 }} />
              <i style={{ background: "var(--text-2)" }} /> New topics
            </div>
          </>
        )}
      </section>

      <div className="bento mt">
        <section className="cell half">
          <h2 className="section">The ladder</h2>
          <p className="muted small" style={{ margin: "4px 0 20px" }}>
            Each step: done, and missed so far.
          </p>
          <div className="meter-list">
            {INTERVALS.map((d, i) => {
              const l = s.ladder[i];
              const missed = l.due - l.done;
              const pct = l.due ? Math.round((l.done / l.due) * 100) : 0;
              return (
                <div key={d} className="meter">
                  <span className="lab">D{d}</span>
                  <span className="track2" title={`${l.done} done, ${missed} missed`}>
                    <b style={{ width: `${l.due ? (l.done / l.due) * 100 : 0}%`, background: "var(--done-fill)" }} />
                    <b style={{ width: `${l.due ? (missed / l.due) * 100 : 0}%`, background: "var(--overdue-fill)", opacity: 0.8 }} />
                  </span>
                  <span className="val">
                    <strong>{l.due ? `${pct}%` : "–"}</strong>
                    <span>
                      {l.done}/{l.due}
                    </span>
                  </span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="cell half">
          <h2 className="section">By subject</h2>
          <p className="muted small" style={{ margin: "4px 0 20px" }}>
            Share of all seven revisions done.
          </p>
          <div className="meter-list">
            {perSubject.length === 0 && <p className="muted">No topics yet.</p>}
            {perSubject.map(({ sub, n, progress }) => (
              <div key={sub.id} className="meter meters-2">
                <span className="lab name">
                  <span className="swatch sm" style={{ background: sub.color, width: 14, height: 14, borderRadius: 4 }} />
                  {sub.name}
                </span>
                <span className="track2">
                  <b style={{ width: `${progress * 100}%`, background: sub.color }} />
                </span>
                <span className="val">
                  <strong>{Math.round(progress * 100)}%</strong>
                  <span>
                    {n} {n === 1 ? "topic" : "topics"}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
      {tip && (
        <div className="tip" style={{ left: tip.x, top: tip.y }}>
          {tip.text}
        </div>
      )}
    </div>
  );
}

function Tile({ v, k, of, unit, tone, bar }: { v: number; k: string; of?: number; unit?: string; tone?: string; bar?: number }) {
  const ratio = bar ?? (of ? v / Math.max(1, of) : undefined);
  return (
    <div className={`tile ${tone ?? ""}`}>
      <div className="v">
        {v}
        {unit && <small>{unit}</small>}
        {of !== undefined && <small>/{of}</small>}
      </div>
      <div className="k">{k}</div>
      {ratio !== undefined && <span className="bar" style={{ width: `${Math.min(1, ratio) * 100}%`, color: tone === "done" ? "var(--done-fill)" : "var(--text-2)" }} />}
    </div>
  );
}

