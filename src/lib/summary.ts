// Kept free of UI imports so the service worker can use it too.
import { db, alive } from "./db";
import { todayKey, type DayKey } from "./dates";
import { pending } from "./schedule";

export async function dueSummary(today: DayKey = todayKey()) {
  const topics = (await db.topics.toArray()).filter(alive);
  let overdue = 0;
  let dueToday = 0;
  let count = 0;
  for (const t of topics) {
    const p = pending(t, today);
    if (p.length) count++;
    for (const s of p) s.status === "overdue" ? overdue++ : dueToday++;
  }
  return { overdue, dueToday, topics: count };
}
