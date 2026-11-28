import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, CalendarDays, Plus, CornerDownLeft } from "lucide-react";
import { addSubject, addTopics, deleteTopic, splitTopics } from "../lib/repo";
import { addDays, fmtShort, todayKey, type DayKey } from "../lib/dates";
import { settings, setSetting, useStore } from "../lib/store";
import type { Subject } from "../lib/db";
import { toast, useSubjects } from "./ui";

/** Finds a subject from "#ent", "#path", "#obg" style prefixes. */
function matchSubject(word: string, list: Subject[]): Subject | undefined {
  const w = word.toLowerCase();
  return (
    list.find((s) => s.short.toLowerCase() === w) ??
    list.find((s) => s.name.toLowerCase() === w) ??
    list.find((s) => s.name.toLowerCase().startsWith(w) || s.short.toLowerCase().startsWith(w))
  );
}

export function SubjectPicker({ value, onChange }: { value?: Subject; onChange: (s: Subject) => void }) {
  const { list } = useSubjects();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hl, setHl] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  const shown = useMemo(() => {
    const w = q.trim().toLowerCase();
    return w ? list.filter((s) => s.name.toLowerCase().includes(w) || s.short.toLowerCase().includes(w)) : list;
  }, [q, list]);
  const canCreate = q.trim() && !list.some((s) => s.name.toLowerCase() === q.trim().toLowerCase());

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const pick = async (s?: Subject) => {
    const subject = s ?? (canCreate ? await addSubject(q) : undefined);
    if (subject) onChange(subject);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={box} style={{ position: "relative" }}>
      <button type="button" className="chip" onClick={() => setOpen((o) => !o)} aria-haspopup="listbox" aria-expanded={open}>
        {value ? <span className="dot" style={{ background: value.color }} /> : null}
        {value?.name ?? "Choose subject"}
        <ChevronDown size={15} />
      </button>
      {open && (
        <div className="popover" style={{ top: 40, left: 0 }} role="listbox">
          <input
            className="input"
            autoFocus
            placeholder="Find or add a subject"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setHl(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") setHl((h) => Math.min(h + 1, shown.length - (canCreate ? 0 : 1)));
              else if (e.key === "ArrowUp") setHl((h) => Math.max(h - 1, 0));
              else if (e.key === "Enter") {
                e.preventDefault();
                pick(shown[hl]);
              } else if (e.key === "Escape") setOpen(false);
            }}
          />
          {shown.map((s, i) => (
            <button key={s.id} type="button" className={`menu-item ${i === hl ? "hl" : ""}`} onMouseEnter={() => setHl(i)} onClick={() => pick(s)}>
              <span className="dot" style={{ background: s.color }} />
              {s.name}
              <span className="right">#{s.short.toLowerCase()}</span>
            </button>
          ))}
          {canCreate && (
            <button type="button" className={`menu-item ${hl === shown.length ? "hl" : ""}`} onClick={() => pick()}>
              <Plus size={16} /> Add “{q.trim()}”
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Composer({ autoFocus, onDone }: { autoFocus?: boolean; onDone?: () => void }) {
  const { list, byId } = useSubjects();
  const s = useStore(settings);
  const [text, setText] = useState("");
  const [day, setDay] = useState<DayKey>(todayKey());
  const [pickDate, setPickDate] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);
  const subject = (s.lastSubjectId && byId.get(s.lastSubjectId)) || list[0];
  const today = todayKey();

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [text]);

  // "#path Hypersensitivity" switches subject as you type
  const onChange = (v: string) => {
    const m = v.match(/^#(\S+)\s/);
    if (m) {
      const found = matchSubject(m[1], list);
      if (found) {
        setSetting("lastSubjectId", found.id);
        v = v.slice(m[0].length);
      }
    }
    setText(v);
  };

  const submit = async () => {
    const titles = splitTopics(text);
    if (!titles.length || !subject) return;
    const added = await addTopics(subject.id, titles, day);
    setText("");
    const n = added.length;
    const when = day === today ? "D0 is due today" : `studied ${fmtShort(day)}`;
    toast(`Added ${n} ${n === 1 ? "topic" : "topics"} to ${subject.name} · ${when}`, {
      label: "Undo",
      run: () => added.forEach((t) => deleteTopic(t.id)),
    });
    onDone?.();
  };

  const lines = splitTopics(text).length;

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <label className="sr-only" htmlFor="composer-input">
        Topics you studied
      </label>
      <textarea
        id="composer-input"
        ref={ref}
        rows={1}
        autoFocus={autoFocus}
        value={text}
        placeholder="What did you study? One topic per line"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            submit();
          }
        }}
      />
      <div className="composer-bar">
        <SubjectPicker value={subject} onChange={(x) => setSetting("lastSubjectId", x.id)} />
        <button type="button" className={`chip ${day === today ? "" : "on"}`} onClick={() => setPickDate((p) => !p)}>
          <CalendarDays size={15} />
          {day === today ? "Today" : day === addDays(today, -1) ? "Yesterday" : fmtShort(day)}
        </button>
        {pickDate && (
          <>
            <button type="button" className="chip" onClick={() => (setDay(addDays(today, -1)), setPickDate(false))}>
              Yesterday
            </button>
            <input
              type="date"
              className="chip"
              max={today}
              value={day}
              onChange={(e) => e.target.value && (setDay(e.target.value), setPickDate(false))}
            />
            {day !== today && (
              <button type="button" className="chip" onClick={() => (setDay(today), setPickDate(false))}>
                Back to today
              </button>
            )}
          </>
        )}
        <span className="spacer" />
        <span className="composer-hint">
          {lines > 1 ? `${lines} topics` : <>Type <kbd>#ent</kbd> to switch subject</>}
        </span>
        <button className="btn primary sm" type="submit" disabled={!lines}>
          Add <CornerDownLeft size={15} />
        </button>
      </div>
    </form>
  );
}
