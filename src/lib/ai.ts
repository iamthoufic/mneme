// Optional AI. Two providers, both chosen by the user in Settings:
//  - Gemini: the user's own free API key from Google AI Studio, called straight from the browser.
//    The key is stored only on this device and never sent anywhere except Google.
//  - On-device: a small open-weight model run in the browser with WebLLM (WebGPU).
//    Downloads once (~1 GB), then works offline. Nothing leaves the device.
import { settings, createStore } from "./store";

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
  if (s.aiProvider === "gemini") return s.geminiKey ? "ready" : "needs-key";
  if (s.aiProvider === "local") {
    if (!hasWebGPU()) return "no-webgpu";
    return engine && engineModel === s.localModel ? "ready" : "needs-download";
  }
  return "off";
}

// ---------- Gemini ----------
const GEMINI = "https://generativelanguage.googleapis.com/v1beta";

export async function listGeminiModels(key: string): Promise<string[]> {
  const res = await fetch(`${GEMINI}/models?pageSize=200`, { headers: { "x-goog-api-key": key } });
  if (!res.ok) throw new Error(res.status === 400 || res.status === 403 ? "That key was rejected by Google." : `Google returned ${res.status}`);
  const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
  return (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""))
    .filter((n) => /^gemini/.test(n) && !/(tts|image|embedding|audio|live|robotics|computer)/.test(n))
    .sort(rankGemini);
}

/** Prefer stable Flash models (fast, generous free tier), newest first. */
function rankGemini(a: string, b: string) {
  const score = (n: string) => (n.includes("flash") ? 0 : 2) + (n.includes("lite") ? 1 : 0) + (/preview|exp/.test(n) ? 3 : 0);
  const ver = (n: string) => parseFloat(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? "0");
  return score(a) - score(b) || ver(b) - ver(a);
}

async function gemini(prompt: string, json: boolean): Promise<string> {
  const s = settings.get();
  const model = s.geminiModel || "gemini-flash-latest";
  const res = await fetch(`${GEMINI}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": s.geminiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, ...(json ? { responseMimeType: "application/json" } : {}) },
    }),
  });
  if (!res.ok) {
    const msg = await res.text();
    if (res.status === 429) throw new Error("Gemini free-tier limit reached. Try again in a minute.");
    throw new Error(`Gemini error ${res.status}: ${msg.slice(0, 160)}`);
  }
  const data = await res.json();
  return data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
}

// ---------- On-device (WebLLM) ----------
type Engine = import("@mlc-ai/web-llm").MLCEngineInterface;
let engine: Engine | null = null;
let engineModel = "";

export async function loadLocal(model = settings.get().localModel): Promise<Engine> {
  if (!hasWebGPU()) throw new Error("This browser has no WebGPU. Use Chrome on Android or desktop, or switch to Gemini.");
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
  if (p === "gemini") return gemini(prompt, json);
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
