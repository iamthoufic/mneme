// Where import links land: /import#d=<code>. Made by ChatGPT, Claude or any assistant through the
// MCP connector. The set lives in the link itself, so nothing is stored on a server.
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import { Download } from "lucide-react";
import { db, alive } from "../lib/db";
import { addCards, addTopics } from "../lib/repo";
import { decodeSet, isMcq, type StudySet } from "../lib/studyset";
import { SetPreview } from "../components/StudyKit";
import { SubjectPicker } from "../components/Composer";
import { toast, useSubjects } from "../components/ui";

export default function Import() {
  const nav = useNavigate();
  const { list } = useSubjects();
  const topics = useLiveQuery(async () => (await db.topics.toArray()).filter(alive), []) ?? [];
  const [set, setSet] = useState<StudySet | null>(null);
  const [error, setError] = useState("");
  const [keep, setKeep] = useState<boolean[]>([]);
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("new");

  useEffect(() => {
    const code = new URLSearchParams(location.hash.slice(1)).get("d");
    if (!code) return setError("This link has no study set in it.");
    decodeSet(code)
      .then((s) => {
        if (!s.cards.length) throw new Error("empty");
        setSet(s);
        setKeep(s.cards.map(() => true));
      })
      .catch(() => setError("This link is damaged or incomplete. Ask your assistant to make it again."));
  }, []);

  // Match the subject and an existing topic by name when we can.
  useEffect(() => {
    if (!set || !list.length || subjectId) return;
    const want = (set.subject ?? "").toLowerCase();
    const sub = list.find((s) => s.name.toLowerCase() === want || s.short.toLowerCase() === want) ?? list.find((s) => want && s.name.toLowerCase().includes(want)) ?? list[0];
    setSubjectId(sub.id);
    const same = topics.find((t) => t.subjectId === sub.id && t.title.toLowerCase() === set.title.toLowerCase());
    if (same) setTopicId(same.id);
  }, [set, list, topics, subjectId]);

  const options = useMemo(() => topics.filter((t) => t.subjectId === subjectId).sort((a, b) => b.studiedOn.localeCompare(a.studiedOn)), [topics, subjectId]);
  const kept = set ? set.cards.filter((_, i) => keep[i]) : [];
  const mcqs = kept.filter(isMcq).length;

  const add = async () => {
    if (!set || !kept.length) return;
    let id = topicId;
    if (id === "new") id = (await addTopics(subjectId, [set.title]))[0].id;
    await addCards(id, kept);
    history.replaceState(null, "", "/import");
    toast(`Added ${kept.length} to ${topicId === "new" ? set.title : options.find((t) => t.id === id)?.title}`);
    nav(`/topic/${id}`);
  };

  return (
    <div className="page narrow">
      <h1 className="display">Import</h1>
      {error ? (
        <div className="empty mt">
          <strong>{error}</strong>
          <div className="mt">
            <Link to="/" className="btn">
              Back to today
            </Link>
          </div>
        </div>
      ) : !set ? null : (
        <>
          <p className="sub" style={{ marginTop: 8 }}>
            <strong>{set.title}</strong>: {set.cards.length} {mcqs === kept.length && mcqs ? "MCQs" : mcqs ? "cards and MCQs" : "flashcards"} from your AI assistant. Untick anything you don't want.
          </p>

          <div className="panel mt stack">
            <div className="import-dest">
              <label className="field">
                <span>Subject</span>
                <SubjectPicker value={list.find((x) => x.id === subjectId)} onChange={(x) => (setSubjectId(x.id), setTopicId("new"))} />
              </label>
              <label className="field">
                <span>Topic</span>
                <select className="select" value={topicId} onChange={(e) => setTopicId(e.target.value)}>
                  <option value="new">New topic: {set.title} (studied today)</option>
                  {options.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <button className="btn primary" disabled={!kept.length || !subjectId} onClick={add}>
                <Download size={16} /> Add {kept.length} to Mneme
              </button>
            </div>
          </div>

          <div className="mt">
            <SetPreview cards={set.cards} keep={keep} setKeep={setKeep} />
          </div>
        </>
      )}
    </div>
  );
}
