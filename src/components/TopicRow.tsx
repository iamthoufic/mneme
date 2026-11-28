import { Link } from "react-router-dom";
import type { Subject, Topic } from "../lib/db";
import { fmtShort, relative, type DayKey } from "../lib/dates";
import { nextUpcoming, pending, stages, isComplete, type Stage } from "../lib/schedule";
import { completeDue, undoStages } from "../lib/repo";
import { Check, SubjectTag, Track, toast } from "./ui";

type Mode = "due" | "doneToday" | "library";

export function TopicRow({ topic, subject, today, mode }: { topic: Topic; subject?: Subject; today: DayKey; mode: Mode }) {
  const all = stages(topic, today);
  const due = pending(topic, today);
  const doneToday = all.filter((s) => s.doneOn === today);

  const tick = async () => {
    if (mode === "doneToday") {
      await undoStages(topic.id, doneToday.map((s) => s.index));
      return;
    }
    const ticked = await completeDue(topic.id, today);
    if (!ticked.length) return;
    const labels = ticked.map((i) => all[i].label).join(", ");
    const next = nextUpcoming({ ...topic, done: { ...topic.done, ...Object.fromEntries(ticked.map((i) => [i, today])) } }, today);
    toast(
      `${topic.title}: ${labels} revised`,
      { label: "Undo", run: () => undoStages(topic.id, ticked) },
      { sub: next ? `Next revision ${next.label}, ${relative(next.due, today)}` : "All seven revisions done. Well earned.", kind: "success" },
    );
  };

  const tone = due.some((s) => s.status === "overdue") ? "overdue" : due.length ? "today" : undefined;
  const next = nextUpcoming(topic, today);

  return (
    <Link to={`/topic/${topic.id}`} className={`row ${mode === "doneToday" ? "is-done" : ""}`}>
      {mode === "library" ? (
        <span className="dot" style={{ background: subject?.color ?? "var(--muted)", width: 12, height: 12 }} />
      ) : (
        <Check
          on={mode === "doneToday"}
          tone={tone}
          onClick={tick}
          label={mode === "doneToday" ? `Mark ${topic.title} as not revised` : `Mark ${topic.title} as revised`}
        />
      )}
      <div style={{ minWidth: 0 }}>
        <div className="title">{topic.title}</div>
        <div className="meta">
          <SubjectTag subject={subject} />
          <span>Studied {fmtShort(topic.studiedOn, topic.studiedOn.slice(0, 4) !== today.slice(0, 4))}</span>
          {mode === "due" && <DueChips stages={due} />}
          {mode === "doneToday" &&
            doneToday.map((s) => (
              <span key={s.index} className="tag done">
                {s.label} done
              </span>
            ))}
          {mode === "library" &&
            (isComplete(topic) ? (
              <span className="tag done">Complete</span>
            ) : next ? (
              <span className={`tag ${next.status === "upcoming" ? "" : next.status}`}>
                {next.label} {next.status === "overdue" ? `· ${next.late}d late` : relative(next.due, today)}
              </span>
            ) : null)}
        </div>
      </div>
      <div className="right">
        <Track topic={topic} today={today} />
      </div>
    </Link>
  );
}

/** One chip for all missed steps (they are revised together), one for today's step. */
function DueChips({ stages: due }: { stages: Stage[] }) {
  const missed = due.filter((s) => s.status === "overdue");
  const todays = due.filter((s) => s.status === "today");
  const range = missed.length > 1 ? `${missed[0].label}–${missed[missed.length - 1].label.replace("Day ", "")}` : missed[0]?.label;
  return (
    <>
      {missed.length > 0 && (
        <span className="tag overdue" title={missed.map((s) => `${s.label}: ${s.late}d late`).join("\n")}>
          {range} · {missed.length > 1 ? `${missed.length} missed` : `${missed[0].late}d late`}
        </span>
      )}
      {todays.map((s) => (
        <span key={s.index} className="tag today">
          {s.label} · today
        </span>
      ))}
    </>
  );
}
