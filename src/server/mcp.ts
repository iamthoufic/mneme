/**
 * Mneme's MCP server (Model Context Protocol, Streamable HTTP, stateless JSON responses).
 * Any MCP-capable assistant (Claude, ChatGPT, Gemini CLI, Cursor, LM Studio…) can read the
 * student's topics and add flashcards, topics and notes. Changes are queued as ops that the
 * app applies the next time it is open.
 */
import { pending, stages, INTERVALS, isComplete } from "../lib/schedule";
import type { Op, Snapshot, SnapTopic, Vault } from "./types";

export const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];
export const SERVER_INFO = { name: "mneme", title: "Mneme", version: "1.0.0" };

const INSTRUCTIONS =
  "Mneme is a medical student's spaced-revision planner (MBBS / NEET-PG). Every topic is revised on a fixed ladder: Day 0, 1, 3, 7, 14, 30 and 60 after it was studied; missed steps stay overdue. " +
  "Call get_today or list_topics first to get real topic ids; never invent ids. When asked to make flashcards, read the topic with get_topic (its notes and existing cards) and write short, exam-focused question/answer cards with add_flashcards. Dates are YYYY-MM-DD in the student's time zone.";

export interface Backend {
  load(): Promise<Vault>;
  save(v: Vault): Promise<void>;
  now(): number;
  newId(): string;
}

type Json = Record<string, unknown>;
interface Tool {
  name: string;
  description: string;
  writes: boolean;
  inputSchema: Json;
  run(args: Json, ctx: Ctx): unknown;
}
interface Ctx {
  snap: Snapshot;
  today: string;
  ops: Op[];
  backend: Backend;
}

const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export function todayIn(tz: string, now: number) {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

function topicSummary(t: SnapTopic, snap: Snapshot, today: string) {
  const subject = snap.subjects.find((s) => s.id === t.subjectId);
  const st = stages(t, today);
  const next = st.find((s) => !s.doneOn);
  return {
    id: t.id,
    title: t.title,
    subject: subject?.name ?? "",
    studied_on: t.studiedOn,
    revisions_done: st.filter((s) => s.doneOn).length,
    overdue: st.filter((s) => s.status === "overdue").map((s) => s.label),
    due_today: st.some((s) => s.status === "today"),
    next_revision: next ? { step: next.label, date: next.due } : null,
    complete: isComplete(t),
    flashcards: snap.cards.filter((c) => c.topicId === t.id).length,
  };
}

function findTopic(ctx: Ctx, id: unknown) {
  const t = ctx.snap.topics.find((x) => x.id === id);
  if (!t) throw new Error(`No topic with id ${String(id)}. Call list_topics to get ids.`);
  return t;
}

export const TOOLS: Tool[] = [
  {
    name: "get_today",
    description: "Today's revision list: overdue topics, topics due today, and totals. Start here.",
    writes: false,
    inputSchema: { type: "object", properties: {} },
    run(_a, ctx) {
      const overdue = [] as unknown[];
      const due = [] as unknown[];
      for (const t of ctx.snap.topics) {
        const p = pending(t, ctx.today);
        if (p.some((s) => s.status === "overdue")) overdue.push(topicSummary(t, ctx.snap, ctx.today));
        else if (p.length) due.push(topicSummary(t, ctx.snap, ctx.today));
      }
      return { today: ctx.today, overdue, due_today: due, total_topics: ctx.snap.topics.length, last_synced: new Date(ctx.snap.updatedAt).toISOString() };
    },
  },
  {
    name: "list_topics",
    description: "Search the student's topics. Filter by subject name and/or text in the title or notes.",
    writes: false,
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", description: "Subject name or short code, e.g. Pathology or path" },
        query: { type: "string", description: "Text to look for in titles and notes" },
        limit: { type: "integer", minimum: 1, maximum: 200, default: 50 },
      },
    },
    run(a, ctx) {
      const q = str(a.query).toLowerCase();
      const s = str(a.subject).toLowerCase();
      const subj = s ? ctx.snap.subjects.filter((x) => x.name.toLowerCase().includes(s) || x.short.toLowerCase() === s).map((x) => x.id) : null;
      const limit = Math.min(200, Math.max(1, Number(a.limit) || 50));
      return ctx.snap.topics
        .filter((t) => (!subj || subj.includes(t.subjectId)) && (!q || t.title.toLowerCase().includes(q) || t.note.toLowerCase().includes(q)))
        .sort((x, y) => y.studiedOn.localeCompare(x.studiedOn))
        .slice(0, limit)
        .map((t) => topicSummary(t, ctx.snap, ctx.today));
    },
  },
  {
    name: "get_topic",
    description: "Everything about one topic: its notes, flashcards and full revision ladder with dates.",
    writes: false,
    inputSchema: { type: "object", properties: { topic_id: { type: "string" } }, required: ["topic_id"] },
    run(a, ctx) {
      const t = findTopic(ctx, a.topic_id);
      return {
        ...topicSummary(t, ctx.snap, ctx.today),
        notes: t.note,
        ladder: stages(t, ctx.today).map((s) => ({ step: s.label, date: s.due, status: s.status, done_on: s.doneOn ?? null })),
        cards: ctx.snap.cards.filter((c) => c.topicId === t.id).map((c) => ({ front: c.front, back: c.back })),
      };
    },
  },
  {
    name: "list_subjects",
    description: "The student's subjects with their short codes and topic counts.",
    writes: false,
    inputSchema: { type: "object", properties: {} },
    run(_a, ctx) {
      return ctx.snap.subjects.map((s) => ({ id: s.id, name: s.name, short: s.short, topics: ctx.snap.topics.filter((t) => t.subjectId === s.id).length }));
    },
  },
  {
    name: "add_flashcards",
    description:
      "Add question/answer flashcards to a topic. Keep each card to one high-yield fact; front is a direct question, back is under 25 words. Avoid duplicating existing cards (see get_topic).",
    writes: true,
    inputSchema: {
      type: "object",
      properties: {
        topic_id: { type: "string" },
        cards: {
          type: "array",
          minItems: 1,
          maxItems: 30,
          items: { type: "object", properties: { front: { type: "string" }, back: { type: "string" } }, required: ["front", "back"] },
        },
      },
      required: ["topic_id", "cards"],
    },
    run(a, ctx) {
      const t = findTopic(ctx, a.topic_id);
      const cards = (Array.isArray(a.cards) ? a.cards : [])
        .slice(0, 30)
        .map((c) => ({ id: ctx.backend.newId(), front: str((c as Json).front, 400), back: str((c as Json).back, 800) }))
        .filter((c) => c.front && c.back);
      if (!cards.length) throw new Error("No valid cards: each needs a front and a back.");
      ctx.ops.push({ id: ctx.backend.newId(), at: ctx.backend.now(), type: "add_cards", topicId: t.id, cards });
      ctx.snap.cards.push(...cards.map((c) => ({ ...c, topicId: t.id })));
      return { added: cards.length, topic: t.title, note: "Cards appear in Mneme the next time the app is open." };
    },
  },
  {
    name: "add_topics",
    description: "Record topics the student studied. Each gets the Day 0–60 revision ladder starting from studied_on (default today).",
    writes: true,
    inputSchema: {
      type: "object",
      properties: {
        subject: { type: "string", description: "Existing subject name or short code" },
        titles: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 30 },
        studied_on: { type: "string", description: "YYYY-MM-DD, not in the future" },
      },
      required: ["subject", "titles"],
    },
    run(a, ctx) {
      const s = str(a.subject).toLowerCase();
      const subject = ctx.snap.subjects.find((x) => x.name.toLowerCase() === s || x.short.toLowerCase() === s) ?? ctx.snap.subjects.find((x) => x.name.toLowerCase().includes(s));
      if (!subject) throw new Error(`Unknown subject "${String(a.subject)}". Call list_subjects.`);
      const on = /^\d{4}-\d{2}-\d{2}$/.test(str(a.studied_on)) && str(a.studied_on) <= ctx.today ? str(a.studied_on) : ctx.today;
      const topics = (Array.isArray(a.titles) ? a.titles : []).map((x) => str(x, 200)).filter(Boolean).slice(0, 30).map((title) => ({ id: ctx.backend.newId(), title }));
      if (!topics.length) throw new Error("Give at least one title.");
      ctx.ops.push({ id: ctx.backend.newId(), at: ctx.backend.now(), type: "add_topics", subjectId: subject.id, studiedOn: on, topics });
      ctx.snap.topics.push(...topics.map((t) => ({ ...t, subjectId: subject.id, studiedOn: on, done: {}, note: "" })));
      return { added: topics.map((t) => ({ id: t.id, title: t.title })), subject: subject.name, studied_on: on, schedule: INTERVALS.map((d) => `Day ${d}`) };
    },
  },
  {
    name: "update_topic_notes",
    description: "Write the topic's notes. mode 'append' adds below the existing notes (default); 'replace' overwrites them.",
    writes: true,
    inputSchema: {
      type: "object",
      properties: { topic_id: { type: "string" }, text: { type: "string" }, mode: { type: "string", enum: ["append", "replace"] } },
      required: ["topic_id", "text"],
    },
    run(a, ctx) {
      const t = findTopic(ctx, a.topic_id);
      const text = str(a.text, 12000);
      if (!text) throw new Error("Text is empty.");
      t.note = a.mode === "replace" ? text : t.note.trim() ? `${t.note.trimEnd()}\n\n${text}` : text;
      ctx.ops.push({ id: ctx.backend.newId(), at: ctx.backend.now(), type: "set_note", topicId: t.id, note: t.note });
      return { topic: t.title, notes_length: t.note.length };
    },
  },
  {
    name: "mark_revised",
    description: "Tick a topic as revised today: completes every revision step that is due or overdue.",
    writes: true,
    inputSchema: { type: "object", properties: { topic_id: { type: "string" } }, required: ["topic_id"] },
    run(a, ctx) {
      const t = findTopic(ctx, a.topic_id);
      const due = pending(t, ctx.today).map((s) => s.index);
      if (!due.length) return { topic: t.title, ticked: [], note: "Nothing was due for this topic." };
      due.forEach((i) => (t.done = { ...t.done, [i]: ctx.today }));
      ctx.ops.push({ id: ctx.backend.newId(), at: ctx.backend.now(), type: "mark_revised", topicId: t.id, stages: due, on: ctx.today });
      return { topic: t.title, ticked: due.map((i) => `Day ${INTERVALS[i]}`) };
    },
  },
];

interface Rpc {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Json;
}
const ok = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const err = (id: Rpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

export async function handleRpc(msg: Rpc, backend: Backend): Promise<object | null> {
  if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") return err(msg?.id, -32600, "Invalid request");
  if (msg.id === undefined) return null; // notification

  switch (msg.method) {
    case "initialize": {
      const wanted = msg.params?.protocolVersion as string;
      return ok(msg.id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(wanted) ? wanted : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      });
    }
    case "ping":
      return ok(msg.id, {});
    case "tools/list":
      return ok(msg.id, {
        tools: TOOLS.map((t) => ({
          name: t.name,
          title: t.name.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()),
          description: t.description,
          inputSchema: t.inputSchema,
          annotations: { readOnlyHint: !t.writes, destructiveHint: false, idempotentHint: !t.writes, openWorldHint: false },
        })),
      });
    case "tools/call": {
      const tool = TOOLS.find((t) => t.name === msg.params?.name);
      if (!tool) return err(msg.id, -32602, `Unknown tool: ${String(msg.params?.name)}`);
      const vault = await backend.load();
      if (!vault.snapshot) {
        return ok(msg.id, { content: [{ type: "text", text: "Mneme hasn't shared any data yet. Open the Mneme app once so it can sync, then try again." }], isError: true });
      }
      const ctx: Ctx = { snap: vault.snapshot, today: todayIn(vault.snapshot.tz, backend.now()), ops: [], backend };
      try {
        const out = tool.run((msg.params?.arguments as Json) ?? {}, ctx);
        if (ctx.ops.length) await backend.save({ snapshot: ctx.snap, ops: [...vault.ops, ...ctx.ops].slice(-500) });
        return ok(msg.id, { content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: Array.isArray(out) ? { items: out } : out, isError: false });
      } catch (e) {
        return ok(msg.id, { content: [{ type: "text", text: (e as Error).message }], isError: true });
      }
    }
    case "resources/list":
      return ok(msg.id, { resources: [] });
    case "prompts/list":
      return ok(msg.id, { prompts: [] });
    default:
      return err(msg.id, -32601, `Method not found: ${msg.method}`);
  }
}

/** A JSON-RPC body may be one message or a batch. */
export async function handleBody(body: unknown, backend: Backend): Promise<unknown> {
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map((m) => handleRpc(m as Rpc, backend)))).filter(Boolean);
    return out.length ? out : null;
  }
  return handleRpc(body as Rpc, backend);
}
