// Optional AI, chosen by the user in Settings:
//  - API key: the user's own key for Gemini, OpenAI, Claude, Grok, Perplexity, DeepSeek, Qwen, Kimi,
//    Mistral, Groq or OpenRouter (see providers.ts). The key is stored only on this device.
//  - On-device: a small open-weight model run in the browser with WebLLM (WebGPU).
//    Downloads once (~1 GB), then works offline. Nothing leaves the device.
import { settings, createStore } from "./store";
import { chat, providerById } from "./providers";

export const LOCAL_MODELS = [
  { id: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC", label: "Qwen 2.5 1.5B", size: "≈1.6 GB", note: "Best quality of the small ones" },
  { id: "gemma3-1b-it-q4f16_1-MLC", label: "Gemma 3 1B", size: "≈0.7 GB", note: "Smallest that still writes decent cards" },
  { id: "Qwen2.5-0.5B-Instruct-q4f16_1-MLC", label: "Qwen 2.5 0.5B", size: "≈0.9 GB", note: "Fastest; for older phones" },
];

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

async function local(prompt: string): Promise<string> {
  const e = await loadLocal();
  const r = await e.chat.completions.create({
    messages: [
      { role: "system", content: "You are a concise medical tutor for Indian MBBS and NEET-PG students." },
      { role: "user", content: prompt },
    ],
    temperature: 0.3,
    max_tokens: 900,
  });
  return r.choices[0]?.message?.content ?? "";
}

// ---------- tasks ----------
async function run(prompt: string, json = false) {
  const p = settings.get().aiProvider;
  if (p === "key") {
    const s = settings.get();
    return chat(providerById(s.keyProvider), s.apiKeys[s.keyProvider] ?? "", s.apiModels[s.keyProvider] ?? "", prompt, json);
  }
  if (p === "local") return local(prompt);
  throw new Error("Turn on AI in Settings first.");
}

function extractJsonArray(text: string): unknown[] {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start < 0 || end < start) throw new Error("The model did not return cards. Try again.");
  return JSON.parse(text.slice(start, end + 1));
}

export async function generateCards(topic: string, subject: string, notes: string): Promise<{ front: string; back: string }[]> {
  const prompt = `Write 6 active-recall flashcards for an MBBS / NEET-PG student.
Subject: ${subject}
Topic: ${topic}
${notes.trim() ? `Student's notes (use them, correct them if wrong):\n${notes.slice(0, 4000)}\n` : ""}
Rules:
- Each card tests ONE high-yield fact that is commonly asked in exams (causes, classic signs, investigation of choice, drug of choice, numbers, eponyms).
- Front: a short direct question. Back: the answer in under 25 words.
- No numbering, no markdown.
Return only a JSON array like [{"front":"...","back":"..."}].`;
  const raw = await run(prompt, true);
  const arr = extractJsonArray(raw);
  return arr
    .map((x) => x as { front?: unknown; back?: unknown })
    .filter((x) => typeof x.front === "string" && typeof x.back === "string")
    .map((x) => ({ front: String(x.front), back: String(x.back) }))
    .slice(0, 12);
}

export async function highYieldPoints(topic: string, subject: string): Promise<string> {
  const prompt = `List the 8 most exam-relevant points about "${topic}" (${subject}) for NEET-PG.
Plain text, one point per line starting with "- ". Keep each line under 20 words. No intro or outro.`;
  return (await run(prompt)).trim();
}
