import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { db, alive } from "../lib/db";
import { addDays, fmtLong, relative } from "../lib/dates";
import { saveDailyNote } from "../lib/repo";
import { useSubjects, useToday } from "../components/ui";

/** Daily notes (formerly Notula): a page per day for quick thoughts, doubts to ask, and things to look up. */
export default function Notula() {
  const today = useToday();
  const [params, setParams] = useSearchParams();
  const day = params.get("d") ?? today;
  // null = no note yet, undefined = still loading
  const res = useLiveQuery(async () => ({ day, note: (await db.notes.get(day)) ?? null }), [day]);
  const note = res && res.day === day ? res.note : undefined;
  const studied = useLiveQuery(async () => (await db.topics.where("studiedOn").equals(day).toArray()).filter(alive), [day]) ?? [];
  const revised = useLiveQuery(async () => (await db.topics.toArray()).filter((t) => alive(t) && Object.values(t.done ?? {}).includes(day)), [day]) ?? [];
  const { byId } = useSubjects();

  const [body, setBody] = useState("");
  const [loaded, setLoaded] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const area = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (note !== undefined && loaded !== day) {
      setBody(note?.body ?? "");
      setLoaded(day);
    }
  }, [note, day, loaded]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(320, el.scrollHeight)}px`;
  }, [body]);

  const go = (n: number) => setParams({ d: addDays(day, n) });

  return (
    <div className="page narrow">
      <div className="between">
        <div>
          <div className="sub">Daily notes · {relative(day, today)}</div>
          <h1 className="display" style={{ marginTop: 6, fontSize: "clamp(32px, 4.4vw, 48px)" }}>
            {fmtLong(day)}
          </h1>
        </div>
        <div className="hstack">
          <button className="btn icon" onClick={() => go(-1)} aria-label="Previous day">
            <ChevronLeft size={18} />
          </button>
          {day !== today && (
            <button className="btn" onClick={() => setParams({})}>
              Today
            </button>
          )}
          <button className="btn icon" onClick={() => go(1)} aria-label="Next day">
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <textarea
        ref={area}
        className="note-area mt"
        placeholder={"Doubts to ask in the ward, things to look up, what clicked today…\n\nNotes save as you type and work offline."}
        value={body}
        onChange={(e) => {
          const v = e.target.value;
          setBody(v);
          clearTimeout(timer.current);
          timer.current = setTimeout(() => saveDailyNote(day, v), 400);
        }}
      />

      {(studied.length > 0 || revised.length > 0) && (
        <div className="grid-2 mt-l" style={{ gridTemplateColumns: "1fr 1fr", gap: 24 }}>
          {[
            ["Studied", studied],
            ["Revised", revised],
          ].map(([label, list]) => (
            <section key={label as string}>
              <div className="date-head" style={{ margin: "0 0 6px 10px" }}>
                {label as string} · {(list as typeof studied).length}
              </div>
              {(list as typeof studied).map((t) => (
                <Link key={t.id} to={`/topic/${t.id}`} className="menu-item">
                  <span className="dot" style={{ background: byId.get(t.subjectId)?.color }} />
                  {t.title}
                </Link>
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
