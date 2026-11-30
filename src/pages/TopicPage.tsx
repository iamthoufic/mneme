import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, CalendarDays, Check as CheckIcon, Sparkles, Trash2, Plus } from "lucide-react";
import { db, alive } from "../lib/db";
import { fmtShort, todayKey } from "../lib/dates";
import { doneCount, stages, STAGE_COUNT } from "../lib/schedule";
import { addCards, deleteCard, deleteTopic, restoreTopic, setStageDone, updateTopic } from "../lib/repo";
import { highYieldPoints } from "../lib/ai";
import { AiStudio } from "../components/StudyKit";
import { requireAi } from "../components/AiGate";
import { DatePicker } from "../components/DatePicker";
import { SubjectPicker } from "../components/Composer";
import { toast, useSubjects, useToday } from "../components/ui";

function useDebounced(fn: (v: string) => void, ms = 500) {
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  return (v: string) => {
    clearTimeout(t.current);
    t.current = setTimeout(() => fn(v), ms);
  };
}

function AutoArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [props.value]);
  return <textarea ref={ref} rows={1} {...props} />;
}

export default function TopicPage() {
  const { id = "" } = useParams();
  const nav = useNavigate();
  const today = useToday();
  const topic = useLiveQuery(() => db.topics.get(id), [id]);
  const cards = useLiveQuery(async () => (await db.cards.where("topicId").equals(id).toArray()).filter(alive), [id]) ?? [];
  const { byId } = useSubjects();

  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");
  const [loadedId, setLoadedId] = useState("");
  const [busy, setBusy] = useState<"" | "points">("");
  const [studio, setStudio] = useState(false);
  const [newCard, setNewCard] = useState({ front: "", back: "" });

  // load once per topic so live updates don't fight the cursor
  useEffect(() => {
    if (topic && loadedId !== topic.id) {
      setTitle(topic.title);
      setNote(topic.note);
      setLoadedId(topic.id);
    }
  }, [topic, loadedId]);

  const saveTitle = useDebounced((v) => v.trim() && updateTopic(id, { title: v.trim() }));
  const saveNote = useDebounced((v) => updateTopic(id, { note: v }));

  if (topic === undefined) return null;
  if (!topic || topic.deleted)
    return (
      <div className="page narrow">
        <p className="muted">This topic was deleted.</p>
        <Link className="btn" to="/">
          Back to today
        </Link>
      </div>
    );

  const subject = byId.get(topic.subjectId);
  const st = stages(topic, today);
  const n = doneCount(topic);

  const appendNote = (text: string) => {
    const next = note.trim() ? `${note.trimEnd()}\n\n${text}` : text;
    setNote(next);
    updateTopic(id, { note: next });
  };

  const runPoints = async () => {
    setBusy("points");
    try {
      const pts = await highYieldPoints(topic.title, subject?.name ?? "");
      const next = note.trim() ? `${note.trimEnd()}\n\nHigh-yield (AI, check before trusting)\n${pts}` : `High-yield (AI, check before trusting)\n${pts}`;
      setNote(next);
      updateTopic(id, { note: next });
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="page narrow">
      <div className="between">
        <button className="btn ghost sm" onClick={() => (history.length > 1 ? nav(-1) : nav("/"))}>
          <ArrowLeft size={16} /> Back
        </button>
        <button
          className="btn ghost sm danger"
          onClick={async () => {
            await deleteTopic(id);
            nav("/");
            toast(`Deleted “${topic.title}”`, { label: "Undo", run: () => restoreTopic(id) });
          }}
        >
          <Trash2 size={16} /> Delete
        </button>
      </div>

      <div className="hstack mt">
        <SubjectPicker value={subject} onChange={(s) => updateTopic(id, { subjectId: s.id })} />
        <DatePicker value={topic.studiedOn} max={todayKey()} onChange={(d) => updateTopic(id, { studiedOn: d })}>
          <CalendarDays size={15} /> Studied {fmtShort(topic.studiedOn, topic.studiedOn.slice(0, 4) !== today.slice(0, 4))}
        </DatePicker>
        <span className="tag">
          {n} / {STAGE_COUNT} revisions
        </span>
      </div>

      <AutoArea
        className="title-input mt"
        value={title}
        aria-label="Topic title"
        onChange={(e) => {
          setTitle(e.target.value.replace(/\n/g, ""));
          saveTitle(e.target.value);
        }}
      />

      <h2 className="section mt-l">Revision ladder</h2>
      <p className="muted small" style={{ margin: "4px 0 14px" }}>
        Dates are fixed from the day you studied it. Tap a step to tick or untick it.
      </p>
      <div className="ladder">
        {st.map((s) => (
          <button
            key={s.index}
            type="button"
            className={`rung ${s.status}`}
            onClick={() => setStageDone(id, s.index, !s.doneOn, today)}
            aria-pressed={!!s.doneOn}
            aria-label={`${s.label}, ${fmtShort(s.due)}, ${s.status}`}
          >
            <span className="lbl">
              <small>Day</small>
              {s.label.replace("Day ", "")}
            </span>
            <span className="dt">
              {fmtShort(s.due)}
              {s.due.slice(0, 4) !== today.slice(0, 4) ? ` ’${s.due.slice(2, 4)}` : ""}
            </span>
            <span className="st">
              {s.status === "done" && (
                <>
                  <CheckIcon size={14} strokeWidth={3} /> {s.doneOn === s.due ? "On time" : fmtShort(s.doneOn!)}
                </>
              )}
              {s.status === "overdue" && `${s.late}d late`}
              {s.status === "today" && "Due today"}
              {s.status === "upcoming" && `in ${-s.late}d`}
            </span>
          </button>
        ))}
      </div>

      <div className="between mt-l">
        <h2 className="section">Notes</h2>
        <button className="btn sm" onClick={() => requireAi() && runPoints()} disabled={!!busy}>
          <Sparkles size={15} /> {busy === "points" ? "Writing…" : "High-yield points"}
        </button>
      </div>
      <div className="panel mt-s">
        <AutoArea
          className="note-area"
          value={note}
          placeholder="Mnemonics, PYQs, page numbers, what you keep forgetting…"
          onChange={(e) => {
            setNote(e.target.value);
            saveNote(e.target.value);
          }}
        />
      </div>

      <div className="between mt-l">
        <h2 className="section">
          Flashcards <span className="count">{cards.length}</span>
        </h2>
        <div className="hstack">
          {cards.length > 0 && (
            <Link className="btn sm" to={`/review?topic=${id}`}>
              Review these
            </Link>
          )}
          <button className={`btn sm ${studio ? "primary" : ""}`} onClick={() => setStudio((x) => !x)}>
            <Sparkles size={15} /> AI study
          </button>
        </div>
      </div>

      {studio && <AiStudio topicId={id} topic={topic.title} subject={subject?.name ?? ""} notes={note} onAppendNote={appendNote} onClose={() => setStudio(false)} />}

      <div className="list mt-s">
        {cards.map((c) => (
          <div key={c.id} className="row" style={{ gridTemplateColumns: "1fr auto" }}>
            <div>
              <div style={{ fontWeight: 650 }}>
                {c.options && <span className="tag" style={{ marginRight: 8 }}>MCQ</span>}
                {c.front}
              </div>
              <div className="muted">{c.options && c.answer !== undefined ? `${"ABCDEF"[c.answer]}. ${c.back}` : c.back}</div>
            </div>
            <button className="btn ghost sm icon" aria-label="Delete card" onClick={() => deleteCard(c.id)}>
              <Trash2 size={15} />
            </button>
          </div>
        ))}
      </div>

      <form
        className="panel mt-s stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!newCard.front.trim() || !newCard.back.trim()) return;
          await addCards(id, [newCard]);
          setNewCard({ front: "", back: "" });
        }}
      >
        <input className="input" placeholder="Question" value={newCard.front} onChange={(e) => setNewCard({ ...newCard, front: e.target.value })} />
        <input className="input" placeholder="Answer" value={newCard.back} onChange={(e) => setNewCard({ ...newCard, back: e.target.value })} />
        <div>
          <button className="btn" type="submit" disabled={!newCard.front.trim() || !newCard.back.trim()}>
            <Plus size={16} /> Add card
          </button>
        </div>
      </form>
    </div>
  );
}
