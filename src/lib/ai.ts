// Optional AI, chosen by the user in Settings:
//  - API key: the user's own key for Gemini, OpenAI, Claude, Grok, Perplexity, DeepSeek, Qwen, Kimi,
//    Mistral, Groq or OpenRouter (see providers.ts). The key is stored only on this device.
//  - On-device: an open-weight model run in the browser with WebLLM (WebGPU).
//    Downloads once, then works offline. Nothing leaves the device.
// Qwen 3.5 is the strongest open family WebLLM ships for factual medical recall at these sizes
// (no medical fine-tune is available for WebLLM yet). Thinking is switched off for speed; prompts
// keep it to standard textbook facts and tell it to skip anything it isn't sure of.
import { settings, createStore } from "./store";
import { chat, providerById } from "./providers";
import { cleanCard, type StudyCard } from "./studyset";

export const LOCAL_MODELS = [
  { id: "Qwen3.5-4B-q4f16_1-MLC", label: "Qwen 3.5 4B", size: "≈2.6 GB", note: "Recommended. Accurate cards and MCQs on most laptops", vram: 3.9 },
  { id: "Qwen3.5-9B-q4f16_1-MLC", label: "Qwen 3.5 9B", size: "≈5.5 GB", note: "Most accurate. Needs a strong GPU (8 GB)", vram: 6.4 },
  { id: "Qwen3.5-2B-q4f16_1-MLC", label: "Qwen 3.5 2B", size: "≈1.4 GB", note: "For phones and older laptops", vram: 2.2 },
];
export const DEFAULT_LOCAL = LOCAL_MODELS[0].id;

export const localProgress = createStore<{ text: string; progress: number } | null>(null);

export const hasWebGPU = () => typeof navigator !== "undefined" && "gpu" in navigator;

export type AiState = "off" | "needs-key" | "no-webgpu" | "needs-download" | "ready";

/** What stands between the user and a working AI call. Never start a request unless this is "ready". */
export function aiState(): AiState {
  const s = settings.get();
  if (s.aiProvider === "key") return s.apiKeys[s.keyProvider] ? "ready" : "needs-key";
  if (s.aiProvider === "local") {
    if (!hasWebGPU()) return "no-webgpu";
    return engine && engineModel === s.localModel ? "ready" : "needs-download";
  }
  return "off";
}

// ---------- On-device (WebLLM) ----------
type Engine = import("@mlc-ai/web-llm").MLCEngineInterface;
let engine: Engine | null = null;
let engineModel = "";

export async function loadLocal(model = settings.get().localModel): Promise<Engine> {
  if (!hasWebGPU()) throw new Error("This browser has no WebGPU. Use Chrome on Android or desktop, or use an API key.");
  if (engine && engineModel === model) return engine;
  const webllm = await import("@mlc-ai/web-llm");
  localProgress.set({ text: "Starting…", progress: 0 });
  engine = await webllm.CreateMLCEngine(model, {
    initProgressCallback: (p) => localProgress.set({ text: p.text, progress: p.progress }),
  });
  engineModel = model;
  localProgress.set(null);
  return engine;
}

const SYSTEM =
  "You are a careful medical tutor for Indian MBBS and NEET-PG students. Use only standard textbook facts (Robbins, Harrison, Guyton, KDT, Park, Bailey & Love, Williams). " +
  "Never invent numbers, eponyms or drug names. If you are not sure of a fact, leave it out or say you are not sure.";

const stripThinking = (t: string) => t.replace(/<think>[\s\S]*?<\/think>/g, "").trim();

async function local(prompt: string, maxTokens = 1400): Promise<string> {
  const e = await loadLocal();
  const r = await e.chat.completions.create({
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: prompt },
    ],
    temperature: 0.2,
    max_tokens: maxTokens,
    extra_body: { enable_thinking: false },
  } as Parameters<typeof e.chat.completions.create>[0] & { stream?: false });
  return stripThinking((r as { choices: { message?: { content?: string | null } }[] }).choices[0]?.message?.content ?? "");
}

// ---------- tasks ----------
async function run(prompt: string, json = false, maxTokens?: number) {
  const p = settings.get().aiProvider;
  if (p === "key") {
    const s = settings.get();
    return chat(providerById(s.keyProvider), s.apiKeys[s.keyProvider] ?? "", s.apiModels[s.keyProvider] ?? "", prompt, json);
  }
  if (p === "local") return local(prompt, maxTokens);
  throw new Error("Turn on AI in Settings first.");
}

function extractJsonArray(text: string): unknown[] {
  const t = text.replace(/```(?:json)?/g, "");
  const start = t.indexOf("[");
  const end = t.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error("The model didn't return a list. Try again, or pick a larger model.");
  try {
    return JSON.parse(t.slice(start, end + 1));
  } catch {
    // small models sometimes stop mid-list: keep the complete objects
    const objs = t.slice(start).match(/\{[^{}]*\}/g) ?? [];
    return objs.flatMap((o) => {
      try {
        return [JSON.parse(o)];
      } catch {
        return [];
      }
    });
  }
}

export type SetKind = "cards" | "mcqs";

const isLocal = () => settings.get().aiProvider === "local";

/** Flashcards or NEET-PG MCQs for a topic, grounded in the student's notes when there are any. */
export async function generateSet(kind: SetKind, topic: string, subject: string, notes: string, count: number): Promise<StudyCard[]> {
  const n = Math.min(count, isLocal() ? 10 : 20);
  const src = notes.trim() ? notes.slice(0, isLocal() ? 2200 : 6000) : "";
  const ground = src
    ? `Student's notes (base the questions on these; fix anything wrong in them):\n"""\n${src}\n"""\n`
    : "";
  const prompt =
    kind === "cards"
      ? `Write ${n} active-recall flashcards.
Subject: ${subject}
Topic: ${topic}
${ground}Rules:
- One high-yield, commonly examined fact per card: cause, classic sign, investigation of choice, drug of choice, key number, eponym.
- "front": a short direct question. "back": the answer in under 20 words.
- Only facts you are sure of. Skip a card rather than guess.
Return only JSON: [{"front":"...","back":"..."}]`
      : `Write ${n} NEET-PG style single-best-answer MCQs.
Subject: ${subject}
Topic: ${topic}
${ground}Rules:
- Each has a clear stem, exactly 4 options, one correct answer.
- Plausible distractors from the same topic; no "all of the above".
- "explain": one or two lines on why the answer is right.
- Only facts you are sure of. Skip a question rather than guess.
Return only JSON: [{"question":"...","options":["...","...","...","..."],"answer":"B","explain":"..."}]`;
  const raw = await run(prompt, true, kind === "mcqs" ? 2200 : 1400);
  const out = extractJsonArray(raw).map(cleanCard).filter((c): c is StudyCard => !!c);
  if (!out.length) throw new Error("Nothing usable came back. Try again, or pick a larger model.");
  return out.slice(0, n);
}

/** A short, careful answer to a question about the topic. */
export async function askTutor(question: string, topic: string, subject: string, notes: string): Promise<string> {
  const prompt = `Topic: ${topic} (${subject})
${notes.trim() ? `Student's notes:\n"""\n${notes.slice(0, isLocal() ? 2000 : 6000)}\n"""\n` : ""}Question: ${question}

Answer for a NEET-PG student in at most 120 words: direct answer first, then the key points as short lines starting with "- ".
If the answer isn't standard textbook knowledge or you are unsure, say so plainly instead of guessing.`;
  return (await run(prompt, false, 700)).trim();
}

export async function highYieldPoints(topic: string, subject: string): Promise<string> {
  const prompt = `List the 8 most exam-relevant points about "${topic}" (${subject}) for NEET-PG.
Plain text, one point per line starting with "- ". Keep each line under 20 words. No intro or outro. Only facts you are sure of.`;
  return (await run(prompt)).trim();
}
