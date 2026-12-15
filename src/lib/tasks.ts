// Notifications, calendar export, and backup.
import { db, alive, TABLES, type Topic, type Subject } from "./db";
import { addDays, todayKey, type DayKey } from "./dates";
import { stages } from "./schedule";
import { settings, setSetting } from "./store";
import { dueSummary } from "./summary";
import { isNative } from "./native";

export { dueSummary };

// ---------- notifications ----------
export const notifySupported = () => isNative || (typeof window !== "undefined" && "Notification" in window && "serviceWorker" in navigator);

const NOTIFY_DAYS = 14; // the app schedules this many days ahead and refreshes on every open
const NOTIFY_BASE = 7000;

/**
 * Android app: schedule real notifications for the next two weeks at the reminder time, each with
 * that day's count. They fire with the app closed. Recomputed whenever the app opens or data changes.
 */
export async function scheduleNativeReminders() {
  if (!isNative) return;
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const ids = Array.from({ length: NOTIFY_DAYS }, (_, i) => ({ id: NOTIFY_BASE + i }));
  await LocalNotifications.cancel({ notifications: ids }).catch(() => {});
  const s = settings.get();
  if (!s.remindersOn) return;
  if ((await LocalNotifications.checkPermissions()).display !== "granted") return;
  const [h, m] = s.reminderTime.split(":").map(Number);
  const today = todayKey();
  const now = Date.now();
  const list = [];
  for (let i = 0; i < NOTIFY_DAYS; i++) {
    const day = addDays(today, i);
    const [y, mo, d] = day.split("-").map(Number);
    const at = new Date(y, mo - 1, d, h, m, 0, 0);
    if (at.getTime() <= now + 30_000) continue;
    if (i === 0 && s.lastNotified === today) continue;
    const sum = await dueSummary(day);
    if (sum.overdue + sum.dueToday === 0) continue;
    list.push({
      id: NOTIFY_BASE + i,
      title: `${sum.topics} topic${sum.topics === 1 ? "" : "s"} to revise today`,
      body: i === 0 && sum.overdue ? `${sum.dueToday} due today · ${sum.overdue} overdue` : `${sum.dueToday + sum.overdue} revisions due`,
      schedule: { at, allowWhileIdle: true },
      smallIcon: "ic_stat_mneme",
      extra: { url: "/" },
    });
  }
  if (list.length) await LocalNotifications.schedule({ notifications: list });
}

export async function enableReminders(): Promise<boolean> {
  if (isNative) {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const p = await LocalNotifications.requestPermissions();
    if (p.display !== "granted") return false;
    setSetting("remindersOn", true);
    await scheduleNativeReminders();
    return true;
  }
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
  if (isNative) {
    // Scheduled notifications cover the app; "force" is the Send test button.
    if (!force) return;
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const sum = await dueSummary(todayKey());
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NOTIFY_BASE + 99,
          title: sum.overdue + sum.dueToday ? `${sum.topics} topics to revise today` : "Nothing due today",
          body: sum.overdue ? `${sum.dueToday} due today · ${sum.overdue} overdue` : `${sum.dueToday} revisions due today`,
          schedule: { at: new Date(Date.now() + 1000) },
          smallIcon: "ic_stat_mneme",
        },
      ],
    });
    return;
  }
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
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(await file.text());
  } catch {
    throw new Error("This file isn't a Mneme backup (it isn't valid JSON).");
  }
  if (!data || data.app !== "mneme") throw new Error("This is not a Mneme backup file.");
  let n = 0;
  await db.transaction("rw", TABLES.map((t) => db.table(t)), async () => {
    for (const t of TABLES) {
      const raw = Array.isArray(data[t]) ? (data[t] as unknown[]) : [];
      // Skip anything that isn't a record we wrote: it needs a string id and a numeric timestamp.
      const rows = raw.filter(
        (r): r is { id: string; updatedAt: number } =>
          !!r && typeof r === "object" && typeof (r as { id?: unknown }).id === "string" && Number.isFinite((r as { updatedAt?: unknown }).updatedAt),
      );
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

export async function download(blob: Blob, name: string) {
  if (isNative) {
    // App web views can't save downloads: write the file and open Android's share sheet
    // (Save to Files / Drive / Calendar / WhatsApp...).
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
    const data = await new Promise<string>((ok, fail) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(",")[1] ?? "");
      r.onerror = () => fail(r.error);
      r.readAsDataURL(blob);
    });
    const file = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache });
    await Share.share({ title: name, files: [file.uri] }).catch((e: Error) => {
      if (!/cancel/i.test(e?.message ?? "")) throw e;
    });
    return;
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export type { Topic, Subject };

/** Set for a moment when this device is cleared, so other tabs drop what they hold in memory. */
export const WIPED = "mneme.wiped";

/**
 * Erase everything Mneme keeps for this person: the local database, settings and keys on this
 * device, the synced copy, and the encrypted copy behind a private AI link. Then start fresh.
 */
export async function deleteAllData() {
  const { account, signOut, deleteCloudData } = await import("./sync");
  if (account.get().user) {
    // Signed in: erase the synced copy too, or it would come back on the next sign-in.
    await deleteCloudData();
    await signOut().catch(() => {});
  }
  await clearDevice();
}

/** Sign out and leave nothing behind. The synced copy stays in the person's account. */
export async function signOutAndClear() {
  const { signOut } = await import("./sync");
  await signOut();
  await clearDevice();
}

/** Erase notes, settings, AI keys and the private AI link from this device only, then reload. */
export async function clearDevice() {
  const { turnOffConnector } = await import("./mcp");
  await turnOffConnector().catch(() => {});
  if (isNative) {
    const { LocalNotifications } = await import("@capacitor/local-notifications");
    const pending = await LocalNotifications.getPending().catch(() => ({ notifications: [] }));
    if (pending.notifications.length) await LocalNotifications.cancel({ notifications: pending.notifications.map((x) => ({ id: x.id })) }).catch(() => {});
  }
  db.close();
  await db.delete();
  try {
    localStorage.setItem(WIPED, String(Date.now())); // other open tabs reload (see main.tsx)
    for (const k of Object.keys(localStorage)) if (k.startsWith("mneme")) localStorage.removeItem(k);
    sessionStorage.clear();
  } catch {
    /* storage blocked: nothing stored there either */
  }
  location.replace("/");
}
