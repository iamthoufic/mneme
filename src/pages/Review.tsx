import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Check as CheckIcon, Sparkles, X } from "lucide-react";
import { db, alive, type Card } from "../lib/db";
import { GRADES, gradeCard, previewIntervals, Rating } from "../lib/repo";
import { CardPreview } from "../components/StudyKit";
import { useSubjects } from "../components/ui";

const NAMES: Record<number, string> = { [Rating.Again]: "Again", [Rating.Hard]: "Hard", [Rating.Good]: "Good", [Rating.Easy]: "Easy" };
const LETTERS = "ABCDEF";

function span(d: Date) {
  const mins = Math.round((d.getTime() - Date.now()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  if (mins < 60 * 24) return `${Math.round(mins / 60)}h`;
  const days = Math.round(mins / 1440);
  return days < 30 ? `${days}d` : `${Math.round(days / 30)}mo`;
}

// What a card looks like, shown before the first card exists.
const SAMPLES = [
  { front: "Drug of choice for absence seizures?", back: "Ethosuximide (valproate if tonic-clonic seizures coexist)." },
  {
    front: "Schwartze sign is seen in",
    back: "Otosclerosis",
    options: ["Otosclerosis", "Glomus tympanicum", "Ménière's disease", "Acoustic neuroma"],
    answer: 0,
    explain: "Flamingo-pink blush behind the drum from active otospongiosis.",
  },
];

export default function Review() {
  const [params] = useSearchParams();
  const topicId = params.get("topic");
  const { byId } = useSubjects();
  // Snapshot the queue when the session starts so graded cards don't reshuffle it.
  const [queue, setQueue] = useState<Card[] | null>(null);
  const [i, setI] = useState(0);
  const [show, setShow] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  const total = useLiveQuery(async () => (await db.cards.toArray()).filter(alive).length, []) ?? 0;
  const topics = useLiveQuery(() => db.topics.toArray(), []) ?? [];
  const topicById = useMemo(() => new Map(topics.map((t) => [t.id, t])), [topics]);

  useEffect(() => {
    (async () => {
      const all = (topicId ? await db.cards.where("topicId").equals(topicId).toArray() : await db.cards.where("due").belowOrEqual(Date.now()).toArray()).filter(alive);
      setQueue(all.sort((a, b) => a.due - b.due));
      setI(0);
      setShow(false);
      setPicked(null);
    })();
  }, [topicId]);

  const card = queue?.[i];
  const mcq = !!card?.options && card.options.length >= 2 && card.answer !== undefined;
  const preview = useMemo(() => (card ? previewIntervals(card) : {}), [card]);
  // after an MCQ, suggest the grade: right → Good, wrong → Again
  const suggested = mcq && picked !== null ? (picked === card!.answer ? Rating.Good : Rating.Again) : Rating.Good;

  const grade = async (g: number) => {
    if (!card) return;
    await gradeCard(card.id, g as (typeof GRADES)[number]);
    // "Again" cards come back at the end of this session
    if (g === Rating.Again) setQueue((q) => (q ? [...q, card] : q));
    setI((n) => n + 1);
    setShow(false);
    setPicked(null);
  };

  const pick = (n: number) => {
    if (show) return;
    setPicked(n);
    setShow(true);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (!show && mcq && /^[1-6]$/.test(e.key) && Number(e.key) <= card!.options!.length) return pick(Number(e.key) - 1);
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!show) setShow(true);
        else grade(suggested);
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
      {card && (
        <div className="fc-progress mt-s" aria-hidden>
          <i style={{ width: `${(i / queue.length) * 100}%` }} />
        </div>
      )}

      {!card ? (
        <>
          <div className="empty empty-hero mt">
            <h2 className="empty-title">{queue.length ? "Session done" : total ? "Nothing due right now" : "No flashcards yet"}</h2>
            <p className="empty-text">
              {total ? (
                <>Each card comes back just before you would forget it. Check in again later.</>
              ) : (
                <>
                  Open any topic and tap{" "}
                  <span className="chip-inline">
                    <Sparkles size={14} /> AI study
                  </span>{" "}
                  to make flashcards or MCQs from your notes, or write your own.
                </>
              )}
            </p>
            <div className="hstack">
              {!total && (
                <Link to="/topics" className="btn primary">
                  Open topics
                </Link>
              )}
              <Link to="/" className="btn">
                Back to today
              </Link>
            </div>
          </div>
          {!total && (
            <div className="mt-l">
              <div className="eyebrow" style={{ marginBottom: 10 }}>
                What a card looks like
              </div>
              <div className="sc-list two">
                {SAMPLES.map((c) => (
                  <CardPreview key={c.front} card={c} />
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <article className="fc mt">
            {topic && (
              <div className="fc-eyebrow">
                <span className="dot" style={{ background: subject?.color }} /> {subject?.name} · <strong>{topic.title}</strong>
                {mcq && <span className="tag" style={{ marginLeft: "auto" }}>MCQ</span>}
              </div>
            )}
            <div className="fc-q">{card.front}</div>

            {mcq ? (
              <div className="fc-opts">
                {card.options!.map((o, n) => {
                  const state = !show ? "" : n === card.answer ? "right" : n === picked ? "wrong" : "dim";
                  return (
                    <button key={n} className={`fc-opt ${state}`} onClick={() => pick(n)} disabled={show}>
                      <b>{LETTERS[n]}</b>
                      <span>{o}</span>
                      {state === "right" && <CheckIcon size={18} strokeWidth={3} />}
                      {state === "wrong" && <X size={18} strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>
            ) : (
              show && (
                <>
                  <hr className="fc-rule" />
                  <div className="fc-a">{card.back}</div>
                </>
              )
            )}
            {show && card.explain && <div className="fc-why">{card.explain}</div>}
          </article>

          <div className="mt">
            {!show ? (
              !mcq && (
                <button className="btn primary" style={{ width: "100%", height: 56, fontSize: 17 }} onClick={() => setShow(true)}>
                  Show answer <kbd style={{ color: "inherit", borderColor: "currentColor", opacity: 0.6 }}>Space</kbd>
                </button>
              )
            ) : (
              <div className="grades">
                {GRADES.map((g, n) => (
                  <button key={g} className={`btn ${g === suggested ? "primary" : ""}`} onClick={() => grade(g)}>
                    {NAMES[g]}
                    <small style={g === suggested ? { color: "inherit", opacity: 0.7 } : undefined}>
                      {preview[g] ? span(preview[g]) : ""} · {n + 1}
                    </small>
                  </button>
                ))}
              </div>
            )}
            {!show && mcq && <p className="small muted" style={{ textAlign: "center" }}>Tap an option, or press 1 to {card.options!.length}.</p>}
          </div>
        </>
      )}
    </div>
  );
}
