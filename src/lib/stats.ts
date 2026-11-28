import type { Topic } from "./db";
import { addDays, diffDays, type DayKey } from "./dates";
import { INTERVALS, STAGE_COUNT, isComplete, stages } from "./schedule";

/** Revisions ticked + topics first studied, per day. */
export function activityByDay(topics: Topic[]): Map<DayKey, { revised: number; studied: number }> {
  const m = new Map<DayKey, { revised: number; studied: number }>();
  const bump = (d: DayKey, k: "revised" | "studied") => {
    const v = m.get(d) ?? { revised: 0, studied: 0 };
    v[k]++;
    m.set(d, v);
  };
  for (const t of topics) {
    bump(t.studiedOn, "studied");
    for (const d of Object.values(t.done ?? {})) bump(d, "revised");
  }
  return m;
}

export function streak(topics: Topic[], today: DayKey): number {
  const act = activityByDay(topics);
  let day = act.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (act.has(day)) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function summary(topics: Topic[], today: DayKey) {
  let revisionsDone = 0;
  let onTime = 0;
  let overdueNow = 0;
  let dueSoFar = 0;
  const ladder = INTERVALS.map(() => ({ due: 0, done: 0 }));
  for (const t of topics) {
    for (const s of stages(t, today)) {
      if (s.status !== "upcoming") {
        ladder[s.index].due++;
        dueSoFar++;
      }
      if (s.doneOn) {
        revisionsDone++;
        ladder[s.index].done++;
        if (diffDays(s.due, s.doneOn) <= 0) onTime++;
      }
      if (s.status === "overdue") overdueNow++;
    }
  }
  return {
    studied: topics.length,
    revisionsDone,
    completed: topics.filter(isComplete).length,
    inProgress: topics.filter((t) => !isComplete(t)).length,
    overdueNow,
    onTimeRate: revisionsDone ? Math.round((onTime / revisionsDone) * 100) : 0,
    adherence: dueSoFar ? Math.round((revisionsDone / dueSoFar) * 100) : 0,
    ladder,
    totalStages: topics.length * STAGE_COUNT,
  };
}
