// Notifications, calendar export, and backup.
import { db, alive, TABLES, type Topic, type Subject } from "./db";
import { addDays, todayKey, type DayKey } from "./dates";
import { stages } from "./schedule";
import { settings, setSetting } from "./store";
import { dueSummary } from "./summary";

export { dueSummary };

// ---------- notifications ----------
export const notifySupported = () => typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator;

export async function enableReminders(): Promise<boolean> {
  if (!notifySupported()) return false;
  const p = await Notification.requestPermission();
  if (p !== "granted") return false;
  setSetting("remindersOn", true);
  const reg = await navigator.serviceWorker.ready;
  // Chrome on Android, for installed apps only: lets the reminder fire with the app closed.
  const ps = (reg as ServiceWorkerRegistration & { periodicSync?: { register(tag: string, o: object): Promise<void> } }).periodicSync;
  try {
    await ps?.register("mneme-daily", { minInterval: 12 * 60 * 60 * 1000 });
  } catch {
    /* not granted; foreground reminders still work */
  }
  return true;
}

export async function maybeRemind(force = false) {
  const s = settings.get();
  if (!notifySupported() || Notification.permission !== "granted" || (!s.remindersOn && !force)) return;
  const today = todayKey();
  const now = new Date();
  const [h, m] = s.reminderTime.split(":").map(Number);
  const pastTime = now.getHours() * 60 + now.getMinutes() >= h * 60 + m;
  if (!force && (s.lastNotified === today || !pastTime)) return;
  const sum = await dueSummary(today);
  if (!force && sum.overdue + sum.dueToday === 0) return;
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(sum.overdue + sum.dueToday ? `${sum.topics} topics to revise today` : "Nothing due today", {
    body: sum.overdue ? `${sum.dueToday} due today · ${sum.overdue} overdue` : `${sum.dueToday} revisions due today`,
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    tag: "mneme-daily",
    data: { url: "/" },
  });
  setSetting("lastNotified", today);
}

// ---------- calendar export (.ics): one all-day event per day listing what to revise ----------
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");

export async function exportIcs(): Promise<Blob> {
  const today = todayKey();
  const [topics, subjects] = await Promise.all([db.topics.toArray(), db.subjects.toArray()]);
  const subj = new Map(subjects.map((s) => [s.id, s]));
  const byDay = new Map<DayKey, string[]>();
  for (const t of topics.filter(alive)) {
    for (const s of stages(t, today)) {
      if (s.status === "done" || s.status === "overdue") continue;
      const list = byDay.get(s.due) ?? [];
      list.push(`${t.title} (${s.label}, ${subj.get(t.subjectId)?.short ?? ""})`);
      byDay.set(s.due, list);
    }
  }
  const [h, m] = settings.get().reminderTime.split(":").map(Number);
  const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Mneme//Revision planner//EN", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Mneme revisions"];
  for (const [day, items] of [...byDay].sort(([a], [b]) => a.localeCompare(b))) {
    const d = day.replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:mneme-${d}@mneme.app`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`,
      `DTEND;VALUE=DATE:${addDays(day, 1).replace(/-/g, "")}`,
      `SUMMARY:${esc(`Revise ${items.length} topic${items.length > 1 ? "s" : ""}`)}`,
      `DESCRIPTION:${esc(items.join("\n"))}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:Mneme revisions",
      `TRIGGER:PT${h}H${m}M`,
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return new Blob([lines.join("\r\n")], { type: "text/calendar" });
}

// ---------- backup ----------
export async function exportBackup(): Promise<Blob> {
  const out: Record<string, unknown[]> = {};
  for (const t of TABLES) out[t] = await db.table(t).toArray();
  return new Blob([JSON.stringify({ app: "mneme", version: 1, exportedAt: new Date().toISOString(), ...out }, null, 2)], {
    type: "application/json",
  });
}

export async function importBackup(file: File): Promise<number> {
  const data = JSON.parse(await file.text());
  if (data.app !== "mneme") throw new Error("This is not a Mneme backup file.");
  let n = 0;
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const rows = (data[t] ?? []) as { id: string; updatedAt: number }[];
      for (const r of rows) {
        const cur = await db.table(t).get(r.id);
        if (!cur || r.updatedAt >= cur.updatedAt) {
          await db.table(t).put({ ...r, dirty: 1 });
          n++;
        }
      }
    }
  });
  return n;
}

export function download(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export type { Topic, Subject };

/**
 * Erase everything Mneme keeps for this person: the local database, settings and keys on this
 * device, and the encrypted copy behind a private AI link. Then start fresh.
 */
export async function deleteAllData() {
  const { turnOffConnector } = await import("./mcp");
  const { account, signOut } = await import("./sync");
  await turnOffConnector().catch(() => {});
  if (account.get().user) await signOut().catch(() => {});
  db.close();
  await db.delete();
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith("mneme")) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {
    /* storage blocked: nothing stored there either */
  }
  location.replace("/");
}
