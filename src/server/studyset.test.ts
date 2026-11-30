import { describe, expect, it } from "vitest";
import { handleBody } from "./mcp";
import { cleanCard, decodeSet, encodeSet } from "../lib/studyset";

const open = { mode: "open" as const, origin: "https://mneme.test", load: async () => ({ snapshot: null, ops: [] }), save: async () => {}, now: () => 0, newId: () => "x" };
type Res = { result: { isError: boolean; content: { text: string }[]; tools?: { name: string }[] } };

describe("study sets", () => {
  it("accepts MCQ answers as letters, numbers or text", () => {
    const opts = ["Otosclerosis", "Glomus", "Meniere", "Neuroma"];
    expect(cleanCard({ question: "Schwartze sign?", options: opts, answer: "A" })?.answer).toBe(0);
    expect(cleanCard({ question: "Q", options: opts, answer: "3" })?.answer).toBe(2);
    expect(cleanCard({ question: "Q", options: opts, answer: "Neuroma" })?.back).toBe("Neuroma");
    expect(cleanCard({ question: "Q", options: opts, answer: "Z" })).toBeNull();
    expect(cleanCard({ front: "DOC absence seizure?", back: "Ethosuximide" })).toEqual({ front: "DOC absence seizure?", back: "Ethosuximide", explain: undefined });
  });

  it("round-trips through an import link", async () => {
    const set = { v: 1 as const, title: "Otosclerosis", subject: "ENT", cards: [{ front: "Q", back: "A" }, { front: "Q2", back: "B", options: ["A", "B"], answer: 1 }] };
    const code = await encodeSet(set);
    expect((await decodeSet(code)).cards).toHaveLength(2);
  });

  it("open mode lists only the create tools and returns an import link", async () => {
    const list = (await handleBody({ jsonrpc: "2.0", id: 1, method: "tools/list" }, open)) as Res;
    expect(list.result.tools!.map((t) => t.name)).toEqual(["create_flashcards", "create_mcqs"]);
    const out = (await handleBody(
      {
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: { name: "create_mcqs", arguments: { title: "Otosclerosis", subject: "ENT", questions: [{ question: "Schwartze sign?", options: ["Otosclerosis", "Glomus", "Meniere", "Neuroma"], answer: "A", explanation: "Active otospongiosis" }] } },
      },
      open,
    )) as Res;
    expect(out.result.isError).toBe(false);
    const { import_link } = JSON.parse(out.result.content[0].text);
    expect(import_link).toMatch(/^https:\/\/mneme\.test\/import#d=z/);
    const set = await decodeSet(new URL(import_link).hash.slice(3));
    expect(set.cards[0]).toMatchObject({ answer: 0, back: "Otosclerosis" });
  });

  it("open mode refuses tools that need stored data", async () => {
    const out = (await handleBody({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "get_today", arguments: {} } }, open)) as { error?: { code: number } };
    expect(out.error?.code).toBe(-32602);
  });
});
