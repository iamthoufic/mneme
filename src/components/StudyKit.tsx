// AI study tools for a topic (flashcards, MCQs, ask) and the shared preview used before adding a set.
import { useState } from "react";
import { Check as CheckIcon, Layers, ListChecks, MessageCircleQuestion, Sparkles, X } from "lucide-react";
import { askTutor, generateSet, type SetKind } from "../lib/ai";
import { addCards } from "../lib/repo";
import { isMcq, type StudyCard } from "../lib/studyset";
import { settings, useStore } from "../lib/store";
import { LOCAL_MODELS } from "../lib/ai";
import { providerById } from "../lib/providers";
import { requireAi } from "./AiGate";
import { toast } from "./ui";

const LETTERS = "ABCDEF";

/** One card as it will look in review: question, then the answer (or the options with the right one marked). */
export function CardPreview({ card, keep, onToggle }: { card: StudyCard; keep?: boolean; onToggle?: () => void }) {
  const body = (
    <>
      <div className="sc-q">{card.front}</div>
      {isMcq(card) ? (
        <ol className="sc-opts">
          {card.options!.map((o, i) => (
            <li key={i} className={i === card.answer ? "right" : ""}>
              <b>{LETTERS[i]}</b> {o}
              {i === card.answer && <CheckIcon size={14} strokeWidth={3} />}
            </li>
          ))}
        </ol>
      ) : (
        <div className="sc-a">{card.back}</div>
      )}
      {card.explain && <div className="sc-why">{card.explain}</div>}
    </>
  );
  if (!onToggle) return <div className="sc">{body}</div>;
  return (
    <label className={`sc pick ${keep ? "" : "off"}`}>
      <input type="checkbox" checked={!!keep} onChange={onToggle} />
      <span className="sc-body">{body}</span>
    </label>
  );
}

export function SetPreview({ cards, keep, setKeep }: { cards: StudyCard[]; keep: boolean[]; setKeep: (k: boolean[]) => void }) {
  return (
    <div className="sc-list">
      {cards.map((c, i) => (
        <CardPreview key={i} card={c} keep={keep[i]} onToggle={() => setKeep(keep.map((k, j) => (j === i ? !k : k)))} />
      ))}
    </div>
  );
}

function engineName() {
  const s = settings.get();
  if (s.aiProvider === "local") return LOCAL_MODELS.find((m) => m.id === s.localModel)?.label ?? "On-device model";
  if (s.aiProvider === "key") return providerById(s.keyProvider).name;
  return "";
}

type Mode = SetKind | "ask";

/** The AI panel on a topic page. */
export function AiStudio({ topicId, topic, subject, notes, onAppendNote, onClose }: { topicId: string; topic: string; subject: string; notes: string; onAppendNote: (text: string) => void; onClose: () => void }) {
  useStore(settings);
  const [mode, setMode] = useState<Mode>("cards");
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [set, setSet] = useState<StudyCard[]>([]);
  const [keep, setKeep] = useState<boolean[]>([]);
  const [q, setQ] = useState("");
  const [answer, setAnswer] = useState("");

  const go = async () => {
    if (!requireAi()) return;
    setBusy(true);
    try {
      if (mode === "ask") {
        setAnswer(await askTutor(q, topic, subject, notes));
      } else {
        const out = await generateSet(mode, topic, subject, notes, count);
        setSet(out);
        setKeep(out.map(() => true));
      }
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const kept = set.filter((_, i) => keep[i]);
  const engine = engineName();

  return (
    <div className="studio panel mt-s">
      <div className="between">
        <div className="seg">
          {(
            [
              ["cards", "Flashcards", Layers],
              ["mcqs", "MCQs", ListChecks],
              ["ask", "Ask", MessageCircleQuestion],
            ] as const
          ).map(([m, label, Icon]) => (
            <button
              key={m}
              className={mode === m ? "on" : ""}
              onClick={() => {
                setMode(m);
                setSet([]);
                setAnswer("");
              }}
            >
              <Icon size={15} /> {label}
            </button>
          ))}
        </div>
        <button className="btn ghost sm icon" onClick={onClose} aria-label="Close AI panel">
          <X size={16} />
        </button>
      </div>

      {mode === "ask" ? (
        <form
          className="hstack mt-s"
          onSubmit={(e) => {
            e.preventDefault();
            if (q.trim()) go();
          }}
        >
          <input className="input" style={{ flex: 1 }} placeholder={`Ask about ${topic}`} value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="btn primary" disabled={busy || !q.trim()}>
            <Sparkles size={15} /> {busy ? "Thinking…" : "Ask"}
          </button>
        </form>
      ) : (
        <div className="between mt-s" style={{ flexWrap: "wrap", gap: 10 }}>
          <div className="hstack" style={{ gap: 10 }}>
            <span className="small muted" style={{ fontWeight: 650 }}>How many</span>
            <div className="seg">
              {[5, 10, 15].map((n) => (
                <button key={n} className={count === n ? "on" : ""} onClick={() => setCount(n)}>
                  {n}
                </button>
              ))}
            </div>
          </div>
          <button className="btn primary" onClick={go} disabled={busy}>
            <Sparkles size={15} /> {busy ? "Writing…" : `Make ${mode === "cards" ? "flashcards" : "MCQs"}`}
          </button>
        </div>
      )}

      <p className="small muted" style={{ margin: "10px 0 0" }}>
        {notes.trim() ? <>Uses <strong>your notes</strong> first.</> : <>No notes yet, so it uses <strong>standard textbook facts</strong>. Notes make it more accurate.</>}
        {engine && <> Running on <strong>{engine}</strong>.</>}
      </p>

      {answer && mode === "ask" && (
        <div className="answer mt-s">
          <div className="answer-text">{answer}</div>
          <div className="hstack" style={{ marginTop: 12 }}>
            <button
              className="btn sm"
              onClick={() => {
                onAppendNote(`Q: ${q}\n${answer}`);
                toast("Added to notes");
              }}
            >
              Add to notes
            </button>
            <span className="small muted">AI can be wrong. Check against your textbook.</span>
          </div>
        </div>
      )}

      {set.length > 0 && mode !== "ask" && (
        <div className="mt-s stack">
          <strong className="small">Check these before adding. AI can be wrong; untick anything doubtful.</strong>
          <SetPreview cards={set} keep={keep} setKeep={setKeep} />
          <div>
            <button
              className="btn primary"
              disabled={!kept.length}
              onClick={async () => {
                await addCards(topicId, kept);
                setSet([]);
                toast(`Added ${kept.length} ${mode === "mcqs" ? "MCQs" : "cards"}`);
              }}
            >
              Add {kept.length} {mode === "mcqs" ? "MCQs" : "cards"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
