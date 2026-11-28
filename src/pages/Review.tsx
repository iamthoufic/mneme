import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { db, alive, type Card } from "../lib/db";
import { GRADES, gradeCard, previewIntervals, Rating } from "../lib/repo";
import { useSubjects } from "../components/ui";

const NAMES: Record<number, string> = { [Rating.Again]: "Again", [Rating.Hard]: "Hard", [Rating.Good]: "Good", [Rating.Easy]: "Easy" };

function span(d: Date) {
  const mins = Math.round((d.getTime() - Date.now()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
  const days = Math.round(mins / 1440);
  return days < 30 ? `${days}d` : `${Math.round(days / 30)}mo`;
}

export default function Review() {
  const [params] = useSearchParams();
  const topicId = params.get("topic");
  const { byId } = useSubjects();
  // Snapshot the queue when the session starts so graded cards don't reshuffle it.
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);

  const total = useLiveQuery(async () => (await db.cards.toArray()).filter(alive).length, []) ?? 0;
  const topics = useLiveQuery(() => db.topics.toArray(), []) ?? [];
  const topicById = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  useEffect(() => {
    (async () => {
      const all = (topicId ? await db.cards.where("topicId").equals(topicId).toArray() : await db.cards.where("due").belowOrEqual(Date.now()).toArray()).filter(alive);
      setQueue(all.sort((a, b) => a.due - b.due));
      setI(0);
      setShow(false);
    })();
  }, [topicId]);

  const card = queue?.[i];
  const preview = useMemo(() => (card ? previewIntervals(card) : {}), [card]);

  const grade = async (g: number) => {
    if (!card) return;
    await gradeCard(card.id, g as (typeof GRADES)[number]);
    // "Again" cards come back at the end of this session
    if (g === Rating.Again) setQueue((q) => (q ? [...q, card] : q));
    setI((n) => n + 1);
    setShow(false);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        setShow(true);
      } else if (show && ["1", "2", "3", "4"].includes(e.key)) grade(GRADES[Number(e.key) - 1]);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  if (!queue) return null;
  const topic = card && topicById.get(card.topicId);
  const subject = topic && byId.get(topic.subjectId);

  return (
    <div className="page narrow">
      <div className="between">
        <h1 className="display">Flashcards</h1>
        {queue.length > 0 && card && (
          <span className="tag num">
            {i + 1} / {queue.length}
          </span>
        )}
      </div>
      <p className="sub" style={{ marginTop: 8 }}>
        Scheduled with FSRS, the open-source algorithm used by Anki. Separate from your 7-step topic revisions.
      </p>

      {!card ? (
        <div className="empty mt">
          <strong>{queue.length ? "Session done." : total ? "Nothing due right now." : "No flashcards yet."}</strong>
          {total
            ? "Come back later; each card returns when you are about to forget it."
            : "Open any topic and add cards by hand, or let AI draft them from your notes."}
          <div className="mt">
            <Link to="/" className="btn">
              Back to today
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className="flash mt">
            {topic && (
              <div className="hstack small muted" style={{ fontWeight: 600 }}>
                <span className="dot" style={{ background: subject?.color }} /> {subject?.name} · {topic.title}
              </div>
            )}
            <div className="q">{card.front}</div>
            {show && <div className="a">{card.back}</div>}
          </div>
          <div className="mt">
            {!show ? (
              <button className="btn primary" style={{ width: "100%", height: 56, fontSize: 17 }} onClick={() => setShow(true)}>
                Show answer <kbd style={{ color: "inherit", borderColor: "currentColor", opacity: 0.6 }}>Space</kbd>
              </button>
            ) : (
              <div className="grades">
                {GRADES.map((g, n) => (
                  <button key={g} className={`btn ${g === Rating.Good ? "primary" : ""}`} onClick={() => grade(g)}>
                    {NAMES[g]}
                    <small style={g === Rating.Good ? { color: "inherit", opacity: 0.7 } : undefined}>
                      {preview[g] ? span(preview[g]) : ""} · {n + 1}
                    </small>
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
