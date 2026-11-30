// The app side of the MCP connector.
// The connection link holds a random secret created here; it never leaves this device except
// inside the link the user pastes into their AI app. The app shares a snapshot of study data with
// the connector and applies the changes an assistant made (each exactly once).
import { liveQuery } from "dexie";
import { db, alive } from "./db";
import { addCards, addTopics, setStageDone, updateTopic } from "./repo";
import { settings, setSetting, createStore } from "./store";
import type { Op, Snapshot } from "../server/types";

export type McpStatus = { state: "off" | "syncing" | "ok" | "unavailable" | "error"; message?: string; applied?: number };
export const mcpStatus = createStore<McpStatus>({ state: settings.get().mcpToken ? "ok" : "off" });

const b64u = (u: Uint8Array) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export function newToken() {
  return `mn_${b64u(crypto.getRandomValues(new Uint8Array(32)))}`;
}

export const connectorUrl = (token: string) => `${location.origin}/api/mcp?token=${token}`;

async function snapshot(): Promise<Snapshot> {
  const [subjects, topics, cards] = await Promise.all([db.subjects.toArray(), db.topics.toArray(), db.cards.toArray()]);
  return {
    v: 1,
    tz: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
    updatedAt: Date.now(),
    subjects: subjects.filter(alive).map(({ id, name, short }) => ({ id, name, short })),
    topics: topics.filter(alive).map(({ id, subjectId, title, studiedOn, done, note }) => ({ id, subjectId, title, studiedOn, done, note })),
    cards: cards.filter(alive).map(({ id, topicId, front, back }) => ({ id, topicId, front, back })),
  };
}

async function apply(op: Op): Promise<boolean> {
  switch (op.type) {
    case "add_cards": {
      if (!(await db.topics.get(op.topicId))) return true; // topic deleted meanwhile: drop the op
      const existing = new Set((await db.cards.bulkGet(op.cards.map((c) => c.id))).filter(Boolean).map((c) => c!.id));
      await addCards(op.topicId, op.cards.filter((c) => !existing.has(c.id)));
      return true;
    }
    case "add_topics": {
      if (!(await db.subjects.get(op.subjectId))) return true;
      const existing = new Set((await db.topics.bulkGet(op.topics.map((t) => t.id))).filter(Boolean).map((t) => t!.id));
      const fresh = op.topics.filter((t) => !existing.has(t.id));
      if (fresh.length) await addTopics(op.subjectId, fresh.map((t) => t.title), op.studiedOn, fresh.map((t) => t.id));
      return true;
    }
    case "set_note":
      if (await db.topics.get(op.topicId)) await updateTopic(op.topicId, { note: op.note });
      return true;
    case "mark_revised":
      if (await db.topics.get(op.topicId)) for (const s of op.stages) await setStageDone(op.topicId, s, true, op.on);
      return true;
  }
  return true;
}

let running = false;

/** Share the latest data and bring in anything an assistant added. */
export async function syncConnector(): Promise<void> {
  const token = settings.get().mcpToken;
  if (!token || running || !navigator.onLine) return;
  running = true;
  mcpStatus.set((s) => ({ ...s, state: "syncing" }));
  try {
    let applied = 0;
    for (let round = 0; round < 3; round++) {
      const ack = settings.get().mcpApplied ?? [];
      const res = await fetch("/api/mcp-sync", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token, snapshot: await snapshot(), ack }),
      });
      if (res.status === 503 || res.status === 404 || !(res.headers.get("content-type") ?? "").includes("json")) {
        mcpStatus.set({ state: "unavailable", message: "The connector isn't switched on for this site yet." });
        return;
      }
      if (!res.ok) throw new Error(`Sync failed (${res.status})`);
      const { ops } = (await res.json()) as { ops: Op[] };
      const done = new Set(ack);
      const todo = ops.filter((o) => !done.has(o.id)).sort((a, b) => a.at - b.at);
      setSetting("mcpApplied", []); // the server has dropped everything we acknowledged
      if (!todo.length) break;
      const ids: string[] = [];
      for (const op of todo) if (await apply(op)) ids.push(op.id);
      applied += ids.length;
      setSetting("mcpApplied", ids); // acknowledged on the next round
    }
    setSetting("mcpLastSync", Date.now());
    mcpStatus.set({ state: "ok", applied });
  } catch (e) {
    mcpStatus.set({ state: "error", message: (e as Error).message });
  } finally {
    running = false;
  }
}

export async function turnOffConnector() {
  const token = settings.get().mcpToken;
  if (token) await fetch("/api/mcp-sync", { method: "DELETE", headers: { "content-type": "application/json" }, body: JSON.stringify({ token }) }).catch(() => {});
  setSetting("mcpToken", undefined);
  setSetting("mcpApplied", []);
  setSetting("mcpLastSync", undefined);
  mcpStatus.set({ state: "off" });
}

export async function createConnector(): Promise<string> {
  await turnOffConnector();
  const token = newToken();
  setSetting("mcpToken", token);
  await syncConnector();
  // Don't hand out a link that can't work yet.
  if (mcpStatus.get().state === "unavailable") setSetting("mcpToken", undefined);
  return token;
}

/** Keep the connector fresh while the app is open. */
export function startConnectorSync() {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const soon = (ms = 4000) => {
    clearTimeout(timer);
    timer = setTimeout(() => syncConnector(), ms);
  };
  liveQuery(() => Promise.all([db.topics.toCollection().last(), db.cards.count(), db.topics.count()])).subscribe(() => settings.get().mcpToken && soon());
  setInterval(() => settings.get().mcpToken && document.visibilityState === "visible" && syncConnector(), 60_000);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && settings.get().mcpToken && soon(300));
  window.addEventListener("online", () => settings.get().mcpToken && soon(300));
  if (settings.get().mcpToken) soon(1500);
}
