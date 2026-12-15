// Every local write goes through here so it is stamped for sync.
import { createEmptyCard, fsrs, Rating, type Card as FsrsCard, type Grade } from "ts-fsrs";
import { db, uid, alive, type Card, type Subject, type Topic, type DailyNote } from "./db";
import { DEFAULT_SUBJECTS, SUBJECT_COLORS, LEGACY_SUBJECT_COLORS } from "./subjects";
import { addDays, todayKey, type DayKey } from "./dates";
import { INTERVALS, pending } from "./schedule";

const stamp = <T extends object>(r: T) => ({ ...r, updatedAt: Date.now(), dirty: 1 as const });

// ---------- subjects ----------
export async function ensureDefaultSubjects() {
  if ((await db.subjects.count()) > 0) {
    // move subjects still on an old preset colour to the refreshed palette
    const stale = (await db.subjects.toArray()).filter((s) => LEGACY_SUBJECT_COLORS.includes(s.color.toLowerCase()));
    if (stale.length)
      await db.subjects.bulkPut(
        stale.map((s) => stamp({ ...s, color: SUBJECT_COLORS[LEGACY_SUBJECT_COLORS.indexOf(s.color.toLowerCase())] })),
      );
    return;
  }
  await db.subjects.bulkPut(
    // Every device starts with these, so they aren't an edit: never upload them over subjects
    // the person renamed, recoloured or deleted on another device.
    DEFAULT_SUBJECTS.map((s, i) => ({
      id: `s_${s.short.toLowerCase()}`,
      name: s.name,
      short: s.short,
      color: SUBJECT_COLORS[i % SUBJECT_COLORS.length],
      order: i,
      updatedAt: 0,
      dirty: 0 as const,
    })),
  );
}

export async function addSubject(name: string): Promise<Subject> {
  const n = await db.subjects.count();
  const clean = name.trim();
  const s: Subject = stamp({
    id: uid(),
    name: clean,
    short: clean.slice(0, 5),
    color: SUBJECT_COLORS[n % SUBJECT_COLORS.length],
    order: n,
  });
  await db.subjects.put(s);
  return s;
}

export async function updateSubject(id: string, patch: Partial<Pick<Subject, "name" | "short" | "color" | "order">>) {
  const s = await db.subjects.get(id);
  if (s) await db.subjects.put(stamp({ ...s, ...patch }));
}

export async function deleteSubject(id: string) {
  const used = (await db.topics.where("subjectId").equals(id).filter(alive).count()) > 0;
  if (used) throw new Error("This subject still has topics. Move or delete them first.");
  const s = await db.subjects.get(id);
  if (s) await db.subjects.put(stamp({ ...s, deleted: 1 }));
}

// ---------- topics ----------
/** Accepts one topic per line; strips bullets and numbering from pasted lists. */
export function splitTopics(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((t) => t.replace(/^\s*(?:[-*•▪◦]|\d+[.)])\s*/, "").trim())
    .filter(Boolean);
}

export async function addTopics(subjectId: string, titles: string[], studiedOn: DayKey = todayKey(), ids?: string[]): Promise<Topic[]> {
  const now = Date.now();
  const topics: Topic[] = titles
    .filter(Boolean)
    .map((title, i) => stamp({ id: ids?.[i] ?? uid(), subjectId, title, studiedOn, done: {}, note: "", createdAt: now + i }));
  await db.topics.bulkPut(topics);
  return topics;
}

export async function updateTopic(id: string, patch: Partial<Pick<Topic, "title" | "subjectId" | "studiedOn" | "note">>) {
  const t = await db.topics.get(id);
  if (t) await db.topics.put(stamp({ ...t, ...patch }));
}

export async function setStageDone(id: string, stage: number, done: boolean, on: DayKey = todayKey()) {
  const t = await db.topics.get(id);
  if (!t) return;
  const next = { ...t.done };
  if (done) next[stage] = on;
  else delete next[stage];
  await db.topics.put(stamp({ ...t, done: next }));
}

/** Tick every stage that is due or overdue. Returns the stages ticked, for undo. */
export async function completeDue(id: string, today: DayKey = todayKey()): Promise<number[]> {
  const t = await db.topics.get(id);
  if (!t) return [];
  const ticked = pending(t, today).map((s) => s.index);
  if (!ticked.length) return [];
  const next = { ...t.done };
  ticked.forEach((i) => (next[i] = today));
  await db.topics.put(stamp({ ...t, done: next }));
  return ticked;
}

export async function undoStages(id: string, indices: number[]) {
  const t = await db.topics.get(id);
  if (!t) return;
  const next = { ...t.done };
  indices.forEach((i) => delete next[i]);
  await db.topics.put(stamp({ ...t, done: next }));
}

export async function deleteTopic(id: string) {
  const t = await db.topics.get(id);
  if (!t) return;
  await db.topics.put(stamp({ ...t, deleted: 1 }));
  const cards = await db.cards.where("topicId").equals(id).toArray();
  await db.cards.bulkPut(cards.map((c) => stamp({ ...c, deleted: 1 as const })));
}

export async function restoreTopic(id: string) {
  const t = await db.topics.get(id);
  if (t) await db.topics.put(stamp({ ...t, deleted: 0 }));
  const cards = await db.cards.where("topicId").equals(id).toArray();
  await db.cards.bulkPut(cards.map((c) => stamp({ ...c, deleted: 0 as const })));
}

// ---------- flashcards (FSRS via ts-fsrs) ----------
const scheduler = fsrs({ enable_fuzz: true, maximum_interval: 365 });

const serialise = (c: FsrsCard) => JSON.stringify(c);
const parse = (s: string): FsrsCard => {
  const c = JSON.parse(s);
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
};

export type NewCard = { front: string; back: string; id?: string; options?: string[]; answer?: number; explain?: string };

export async function addCards(topicId: string, pairs: NewCard[]) {
  const now = new Date();
  const cards: Card[] = pairs
    .filter((p) => p.front?.trim() && p.back?.trim())
    .map((p) => {
      const f = createEmptyCard(now);
      const mcq = p.options && p.options.length >= 2 && p.answer !== undefined ? { options: p.options, answer: p.answer } : {};
      return stamp({ id: p.id ?? uid(), topicId, front: p.front.trim(), back: p.back.trim(), ...mcq, ...(p.explain ? { explain: p.explain } : {}), fsrs: serialise(f), due: f.due.getTime() });
    });
  await db.cards.bulkPut(cards);
  return cards;
}

export async function updateCard(id: string, patch: Partial<Pick<Card, "front" | "back">>) {
  const c = await db.cards.get(id);
  if (c) await db.cards.put(stamp({ ...c, ...patch }));
}

export async function deleteCard(id: string) {
  const c = await db.cards.get(id);
  if (c) await db.cards.put(stamp({ ...c, deleted: 1 }));
}

export const GRADES = [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[];

export function previewIntervals(card: Card, now = new Date()): Record<number, Date> {
  const rec = scheduler.repeat(parse(card.fsrs), now);
  const out: Record<number, Date> = {};
  for (const g of GRADES) out[g] = rec[g].card.due;
  return out;
}

export async function gradeCard(id: string, grade: Grade) {
  const c = await db.cards.get(id);
  if (!c) return;
  const { card } = scheduler.next(parse(c.fsrs), new Date(), grade);
  await db.cards.put(stamp({ ...c, fsrs: serialise(card), due: card.due.getTime() }));
}

export { Rating };

// ---------- Notula daily notes ----------
export async function saveDailyNote(day: DayKey, body: string) {
  const n: DailyNote = stamp({ id: day, body });
  await db.notes.put(n);
}

// ---------- sample data so a new user can see how it works ----------
export async function seedDemo(today: DayKey = todayKey()) {
  const plan: [string, string, number, number][] = [
    ["s_ent", "Otosclerosis", -6, 2],
    ["s_path", "Hypersensitivity reactions", -14, 4],
    ["s_phar", "Beta blockers", -3, 2],
    ["s_med", "Heart failure: NYHA classes", -1, 1],
    ["s_ophth", "Primary open-angle glaucoma", -7, 3],
    ["s_micro", "Staphylococcus aureus", -30, 5],
    ["s_obg", "Pre-eclampsia", 0, 0],
  ];
  for (const [subjectId, title, offset, doneN] of plan) {
    const studiedOn = addDays(today, offset);
    const [t] = await addTopics(subjectId, [title], studiedOn);
    const done: Record<number, DayKey> = {};
    for (let i = 0; i < doneN; i++) done[i] = addDays(studiedOn, INTERVALS[i]);
    await db.topics.put(stamp({ ...t, done }));
  }
}
