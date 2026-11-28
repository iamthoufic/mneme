import { addDays, diffDays, type DayKey } from "./dates";

/** The Revision-60 ladder: days after the original study date. */
export const INTERVALS = [0, 1, 3, 7, 14, 30, 60] as const;
export const STAGE_COUNT = INTERVALS.length;
export const stageLabel = (i: number) => `Day ${INTERVALS[i]}`;

/** stage index -> day the revision was ticked off */
export type DoneMap = Record<number, DayKey>;

export interface Schedulable {
  studiedOn: DayKey;
  done: DoneMap;
}

export type StageStatus = "done" | "overdue" | "today" | "upcoming";

export interface Stage {
  index: number;
  label: string;
  due: DayKey;
  doneOn?: DayKey;
  status: StageStatus;
  /** days late (overdue), 0 for today, negative for upcoming */
  late: number;
}

/**
 * The original dates are fixed forever: they derive only from studiedOn.
 * Missing a revision never moves the later ones.
 */
export function stages(t: Schedulable, today: DayKey): Stage[] {
  return INTERVALS.map((offset, index) => {
    const due = addDays(t.studiedOn, offset);
    const doneOn = t.done?.[index];
    const late = diffDays(due, today);
    const status: StageStatus = doneOn ? "done" : late > 0 ? "overdue" : late === 0 ? "today" : "upcoming";
    return { index, label: `Day ${offset}`, due, doneOn, status, late };
  });
}

/** Stages that need doing right now (overdue first, then today). */
export function pending(t: Schedulable, today: DayKey): Stage[] {
  return stages(t, today).filter((s) => s.status === "overdue" || s.status === "today");
}

export function nextUpcoming(t: Schedulable, today: DayKey): Stage | undefined {
  return stages(t, today).find((s) => s.status !== "done");
}

export function doneCount(t: Schedulable): number {
  return Object.keys(t.done ?? {}).length;
}

export function isComplete(t: Schedulable): boolean {
  return doneCount(t) >= STAGE_COUNT;
}

/** Merge two done maps without losing anything (used by sync). Earliest tick wins. */
export function mergeDone(a: DoneMap = {}, b: DoneMap = {}): DoneMap {
  const out: DoneMap = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const i = Number(k);
    out[i] = out[i] && out[i] < v ? out[i] : v;
  }
  return out;
}
