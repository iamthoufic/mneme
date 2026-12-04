import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useSubjects, useToday, useTopics } from "../components/ui";
import { activityByDay, streak, summary } from "../lib/stats";
import { addDays, fmtShort, fromKey, MONTH_SHORT } from "../lib/dates";
import { INTERVALS, isComplete, doneCount, STAGE_COUNT } from "../lib/schedule";

type Tip = { x: number; y: number; text: string } | null;

export default function Stats() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const { list } = useSubjects();
  const thisYear = Number(today.slice(0, 4));
  const [year, setYear] = useState(thisYear);
  const [mode, setMode] = useState<"days" | "weeks">("days");
  const [tip, setTip] = useState<Tip>(null);

  const s = useMemo(() => summary(topics, today), [topics, today]);
  const act = useMemo(() => activityByDay(topics), [topics]);
  // Years start from the first year you used Mneme; a new year appears on 1 January.
  const years = useMemo(() => {
    const first = Math.min(thisYear, ...topics.map((t) => Number(t.studiedOn.slice(0, 4))));
    return Array.from({ length: thisYear - first + 1 }, (_, i) => thisYear - i);
  }, [topics, thisYear]);

  // GitHub layout: one column per week (Sun–Sat), from the week of 1 Jan to the week of 31 Dec
  const cols = useMemo(() => {
    const jan1 = `${year}-01-01`;
    const dec31 = `${year}-12-31`;
    const start = addDays(jan1, -fromKey(jan1).getDay());
    const end = addDays(dec31, 6 - fromKey(dec31).getDay());
    const n = Math.round((fromKey(end).getTime() - fromKey(start).getTime()) / 86_400_000 / 7) + 1;
    return Array.from({ length: n }, (_, w) =>
      Array.from({ length: 7 }, (_, d) => {
        const day = addDays(start, w * 7 + d);
        const a = act.get(day);
        return { day, revised: a?.revised ?? 0, studied: a?.studied ?? 0, future: day > today, outside: day.slice(0, 4) !== String(year) };
      }),
    );
  }, [act, today, year]);
  const weeks = cols.length;

  // a month name above the first week that contains the 1st, never closer than 3 columns to the previous one
  const monthLabels = useMemo(() => {
    let last = -9;
    return cols.map((c, i) => {
      const first = c.find((x) => !x.outside && fromKey(x.day).getDate() === 1);
      if (!first || i - last < 3) return "";
      last = i;
      return MONTH_SHORT[fromKey(first.day).getMonth()];
    });
  }, [cols]);

  const total = cols.flat().filter((c) => !c.outside).reduce((n, c) => n + c.revised + c.studied, 0);
  const max = Math.max(1, ...cols.flat().map((c) => c.revised + c.studied));
  const level = (n: number) => (n === 0 ? "" : n <= max * 0.25 ? "l1" : n <= max * 0.5 ? "l2" : n <= max * 0.75 ? "l3" : "l4");
  const weekTotals = cols.map((c) => ({ start: c[0].day, revised: c.reduce((n, x) => n + (x.outside ? 0 : x.revised), 0), studied: c.reduce((n, x) => n + (x.outside ? 0 : x.studied), 0) }));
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

  // Phones: the year scrolls sideways at a readable square size; open on the current month.
  const scroller = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = scroller.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    const idx = year === thisYear ? cols.findIndex((c) => c.some((x) => x.day === today)) : 0;
    el.scrollLeft = idx <= 0 ? 0 : Math.max(0, (idx / weeks) * el.scrollWidth - el.clientWidth * 0.75);
  }, [year, mode, thisYear, cols, today, weeks]);
  const touch = typeof matchMedia !== "undefined" && matchMedia("(hover: none)").matches;

  return (
    <div className="page">
      <h1 className="display">Progress</h1>

      <div className="tiles mt two-rows">
        <Tile v={s.studied} k="Topics studied" ctx={`${s.studied * 7} revisions planned`} />
        <Tile v={s.revisionsDone} of={dueSoFar} k="Revisions done" ctx="of those due so far" tone="done" meter={dueSoFar ? s.revisionsDone / dueSoFar : 0} />
        <Tile v={s.completed} of={s.studied} k="Finished all 7" ctx="topics through D60" meter={s.studied ? s.completed / s.studied : 0} />
        <Tile v={s.overdueNow} k="Overdue now" ctx={s.overdueNow ? "revisions waiting" : "all caught up"} tone="overdue" />
      </div>
      <div className="tiles mt-s two-rows">
        <Tile v={streak(topics, today)} of="days" k="Current streak" ctx="days in a row with study or revision" />
        <Tile v={s.adherence} unit="%" k="Revision rate" ctx="of due revisions done" meter={s.adherence / 100} />
        <Tile v={s.onTimeRate} unit="%" k="On time" ctx="done on the scheduled day" meter={s.onTimeRate / 100} />
        <Tile v={s.inProgress} k="In the ladder" ctx="topics with steps left" />
      </div>

      <section className="panel mt-l">
        <div className="between" style={{ marginBottom: 16 }}>
          <div>
            <h2 className="section">Activity</h2>
            <p className="muted small" style={{ margin: "4px 0 0" }}>
              <strong className="num" style={{ color: "var(--text)" }}>{total.toLocaleString()}</strong> {total === 1 ? "activity" : "activities"} in {year}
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
            <div className="seg" aria-label="Year">
              {years.map((y) => (
                <button key={y} className={year === y ? "on" : ""} onClick={() => setYear(y)}>
                  {y}
                </button>
              ))}
            </div>
          </div>
        </div>

        {mode === "days" ? (
          <>
            <div className="heat-scroll" ref={scroller} onScroll={() => setTip(null)}>
            <div className="heat-fluid" style={{ "--cols": weeks, "--max": "1fr" } as React.CSSProperties} onMouseLeave={() => setTip(null)}>
              <span />
              <div className="mrow">
                {monthLabels.map((m, i) => (
                  <span key={i}>{m}</span>
                ))}
              </div>
              <div className="dlab">
                {["", "Mon", "", "Wed", "", "Fri", ""].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div className="cells">
                {cols.flat().map((c) => (
                  <i
                    key={c.day}
                    className={c.outside ? "blank" : `${level(c.revised + c.studied)} ${c.future ? "fut" : ""}`}
                    onMouseEnter={(e) => !c.outside && showTip(e, ghText(c.revised + c.studied, c.day, c.future))}
                  />
                ))}
              </div>
            </div>
            </div>
            <div className="between mt-s">
              <span className="muted small">{touch ? "Tap a square for details" : "Hover a square for details"}</span>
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
            <div className="heat-scroll" ref={scroller} onScroll={() => setTip(null)} style={{ "--cols": weeks } as React.CSSProperties}>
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
                <span key={w.start}>{monthLabels[i]}</span>
              ))}
            </div>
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
                  <span className="lab">Day {d}</span>
                  <span className="track2" title={l.due ? `${l.done} of ${l.due} done on time or late, ${missed} still missed` : "Not due yet"}>
                    <b style={{ width: `${l.due ? (l.done / l.due) * 100 : 0}%`, background: "var(--done-fill)" }} />
                    <b style={{ width: `${l.due ? (missed / l.due) * 100 : 0}%`, background: "var(--overdue-fill)", opacity: 0.8 }} />
                  </span>
                  <span className="val">
                    <strong>{l.due ? `${pct}%` : "–"}</strong>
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
      {/* in <body>, outside the text-size zoom, so it lines up with what the pointer is on */}
      {tip &&
        createPortal(
          <div className="tip" style={{ left: tip.x, top: tip.y }}>
            {tip.text}
          </div>,
          document.body,
        )}
    </div>
  );
}

const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const ordinal = (n: number) => n + (n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th");

/** GitHub's tooltip wording: "No activity on March 16th." / "3 activities on March 16th." */
function ghText(n: number, day: string, future: boolean) {
  const d = fromKey(day);
  const when = `${MONTHS_LONG[d.getMonth()]} ${ordinal(d.getDate())}`;
  if (future) return `${when} is still ahead.`;
  return n === 0 ? `No activity on ${when}.` : `${n} ${n === 1 ? "activity" : "activities"} on ${when}.`;
}

function Tile({ v, k, of, unit, tone, ctx, meter }: { v: number; k: string; of?: number | string; unit?: string; tone?: string; ctx?: string; meter?: number }) {
  return (
    <div className={`tile ${tone ?? ""}`}>
      <div className="v">
        {v}
        {unit && <span className="unit">{unit}</span>}
        {of !== undefined && <span className="of">{typeof of === "number" ? `of ${of}` : of}</span>}
      </div>
      <div className="k">{k}</div>
      {ctx && <div className="ctx">{ctx}</div>}
      {meter !== undefined && (
        <div className="meter-mini" role="meter" aria-valuenow={Math.round(meter * 100)} aria-valuemin={0} aria-valuemax={100}>
          <i style={{ width: `${Math.min(1, meter) * 100}%` }} />
        </div>
      )}
    </div>
  );
}
