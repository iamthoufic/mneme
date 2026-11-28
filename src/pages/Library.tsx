import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { TopicRow } from "../components/TopicRow";
import { useSubjects, useToday, useTopics } from "../components/ui";
import { fmtLong, type DayKey } from "../lib/dates";
import { isComplete, pending } from "../lib/schedule";
import type { Topic } from "../lib/db";

type Filter = "all" | "active" | "overdue" | "complete";

export default function Library() {
  const today = useToday();
  const topics = useTopics() ?? [];
  const { list, byId } = useSubjects();
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  const counts = useMemo(
    () => ({
      all: topics.length,
      active: topics.filter((t) => !isComplete(t)).length,
      overdue: topics.filter((t) => pending(t, today).some((s) => s.status === "overdue")).length,
      complete: topics.filter(isComplete).length,
    }),
    [topics, today],
  );

  const groups = useMemo(() => {
    const w = q.trim().toLowerCase();
    const shown = topics.filter((t) => {
      if (subject && t.subjectId !== subject) return false;
      if (w && !t.title.toLowerCase().includes(w) && !t.note.toLowerCase().includes(w)) return false;
      if (filter === "active") return !isComplete(t);
      if (filter === "complete") return isComplete(t);
      if (filter === "overdue") return pending(t, today).some((s) => s.status === "overdue");
      return true;
    });
    const g = new Map<DayKey, Topic[]>();
    for (const t of shown.sort((a, b) => b.studiedOn.localeCompare(a.studiedOn) || b.createdAt - a.createdAt)) {
      g.set(t.studiedOn, [...(g.get(t.studiedOn) ?? []), t]);
    }
    return [...g];
  }, [topics, q, subject, filter, today]);

  const usedSubjects = list.filter((s) => topics.some((t) => t.subjectId === s.id));

  return (
    <div className="page fill">
      <h1 className="display">Topics</h1>
      <p className="sub" style={{ marginTop: 8 }}>
        Everything you have studied, by the day you studied it.
      </p>

      <div className="hstack mt" style={{ gap: 12 }}>
        <div style={{ position: "relative", flex: "1 1 280px" }}>
          <Search size={18} style={{ position: "absolute", left: 14, top: 14, color: "var(--muted)" }} />
          <input className="input" style={{ paddingLeft: 42 }} placeholder="Search topics and notes" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select" style={{ flex: "0 1 220px" }} value={subject} onChange={(e) => setSubject(e.target.value)} aria-label="Subject">
          <option value="">All subjects</option>
          {usedSubjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="hstack mt-s">
        {(["all", "active", "overdue", "complete"] as Filter[]).map((f) => (
          <button key={f} className={`chip ${filter === f ? "on" : ""}`} onClick={() => setFilter(f)}>
            {{ all: "All", active: "In progress", overdue: "Has overdue", complete: "Completed" }[f]} · {counts[f]}
          </button>
        ))}
      </div>

      <div className="fill-body scroll-y fade-edge mt" style={{ margin: "16px -8px 0", padding: "0 8px" }}>
        {groups.length === 0 && <p className="muted" style={{ padding: "14px" }}>{topics.length ? "Nothing matches." : "No topics yet. Add one from Today."}</p>}
        {groups.map(([day, ts]) => (
          <section key={day}>
            <div className="date-head">
              {fmtLong(day)}
              {day.slice(0, 4) !== today.slice(0, 4) ? ` ${day.slice(0, 4)}` : ""} · {ts.length}
            </div>
            <div className="list">
              {ts.map((t) => (
                <TopicRow key={t.id} topic={t} subject={byId.get(t.subjectId)} today={today} mode="library" />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
