import { describe, expect, it, vi, beforeEach } from "vitest";
import { handleBody, todayIn } from "./mcp";
import type { Snapshot, Vault } from "./types";

const snap = (): Snapshot => ({
  v: 1,
  tz: "Asia/Kolkata",
  updatedAt: 0,
  subjects: [
    { id: "s_ent", name: "ENT", short: "ENT" },
    { id: "s_path", name: "Pathology", short: "Path" },
  ],
  topics: [{ id: "t1", subjectId: "s_ent", title: "Otosclerosis", studiedOn: "2026-11-22", done: { 0: "2026-11-22", 1: "2026-11-23" }, note: "Schwartze sign" }],
  cards: [],
});

function backend(initial: Vault) {
  let vault = structuredClone(initial);
  let n = 0;
  return {
    get vault() {
      return vault;
    },
    load: async () => structuredClone(vault),
    save: async (v: Vault) => void (vault = structuredClone(v)),
    now: () => Date.UTC(2026, 10, 30, 6), // 30 Nov 2026, 11:30 IST
    newId: () => `id${++n}`,
  };
}

const call = (b: ReturnType<typeof backend>, name: string, args: object = {}) =>
  handleBody({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }, b) as Promise<{ result: { isError: boolean; content: { text: string }[] } }>;

describe("MCP server", () => {
  it("handshakes and lists tools", async () => {
    const b = backend({ snapshot: snap(), ops: [] });
    const init = (await handleBody({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18" } }, b)) as { result: { protocolVersion: string } };
    expect(init.result.protocolVersion).toBe("2025-06-18");
    const list = (await handleBody({ jsonrpc: "2.0", id: 2, method: "tools/list" }, b)) as { result: { tools: { name: string }[] } };
    expect(list.result.tools.map((t) => t.name)).toContain("add_flashcards");
    expect(await handleBody({ jsonrpc: "2.0", method: "notifications/initialized" }, b)).toBeNull();
  });

  it("reports today's overdue topic in the student's time zone", async () => {
    const b = backend({ snapshot: snap(), ops: [] });
    const r = await call(b, "get_today");
    const out = JSON.parse(r.result.content[0].text);
    expect(out.today).toBe("2026-11-30");
    expect(out.overdue[0].title).toBe("Otosclerosis");
    expect(out.overdue[0].overdue).toEqual(["Day 3", "Day 7"]);
  });

  it("queues flashcards for the app and shows them to the assistant immediately", async () => {
    const b = backend({ snapshot: snap(), ops: [] });
    const r = await call(b, "add_flashcards", { topic_id: "t1", cards: [{ front: "Tympanogram in otosclerosis?", back: "As type" }, { front: "", back: "x" }] });
    expect(r.result.isError).toBe(false);
    expect(b.vault.ops).toHaveLength(1);
    expect(b.vault.ops[0]).toMatchObject({ type: "add_cards", topicId: "t1" });
    expect(b.vault.snapshot!.cards).toHaveLength(1);
  });

  it("adds topics to a subject by short code and ticks revisions", async () => {
    const b = backend({ snapshot: snap(), ops: [] });
    await call(b, "add_topics", { subject: "path", titles: ["Amyloidosis"] });
    expect(b.vault.snapshot!.topics.at(-1)).toMatchObject({ title: "Amyloidosis", subjectId: "s_path", studiedOn: "2026-11-30" });
    const r = await call(b, "mark_revised", { topic_id: "t1" });
    expect(JSON.parse(r.result.content[0].text).ticked).toEqual(["Day 3", "Day 7"]);
    expect(b.vault.ops.map((o) => o.type)).toEqual(["add_topics", "mark_revised"]);
  });

  it("refuses unknown ids instead of guessing", async () => {
    const b = backend({ snapshot: snap(), ops: [] });
    const r = await call(b, "get_topic", { topic_id: "nope" });
    expect(r.result.isError).toBe(true);
    expect(b.vault.ops).toHaveLength(0);
  });

  it("asks the student to open the app when nothing is synced yet", async () => {
    const r = await call(backend({ snapshot: null, ops: [] }), "get_today");
    expect(r.result.isError).toBe(true);
  });

  it("falls back to UTC for a bad time zone", () => {
    expect(todayIn("Not/AZone", Date.UTC(2026, 0, 2))).toBe("2026-01-02");
  });
});

describe("vault", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    process.env.KV_REST_API_URL = "https://kv.test";
    process.env.KV_REST_API_TOKEN = "t";
    vi.stubGlobal("fetch", async (_u: string, init: { body: string }) => {
      const [cmd, key, val] = JSON.parse(init.body);
      const result = cmd === "GET" ? store.get(key) ?? null : cmd === "SET" ? (store.set(key, val), "OK") : (store.delete(key), 1);
      return new Response(JSON.stringify({ result }));
    });
  });

  it("encrypts at rest and only the right link can read it", async () => {
    const { openVault } = await import("./vault");
    const token = "mn_" + "a".repeat(43);
    const v = await openVault(token);
    await v.write({ snapshot: snap(), ops: [] });
    const [stored] = [...store.values()];
    expect(stored).not.toContain("Otosclerosis");
    expect((await v.read()).snapshot!.topics[0].title).toBe("Otosclerosis");
    const other = await openVault("mn_" + "b".repeat(43));
    expect((await other.read()).snapshot).toBeNull();
    await v.remove();
    expect(store.size).toBe(0);
  });
});
