// Bring-your-own-key AI providers. Keys stay in this browser. Calls go straight to the provider;
// if a provider blocks browser calls (CORS), they go through /api/ai, a pass-through on our Vercel
// deployment that forwards the request and stores nothing.
import { SITE } from "./native";
export type Kind = "gemini" | "openai" | "anthropic";

export interface Provider {
  id: string;
  name: string;
  kind: Kind;
  base: string;
  keyUrl: string;
  note: string;
  free?: boolean;
  /** used when the provider has no model-list endpoint */
  presetModels?: string[];
  /** preferred model name fragments, best first */
  prefer: string[];
}

export const PROVIDERS: Provider[] = [
  { id: "gemini", name: "Google Gemini", kind: "gemini", base: "https://generativelanguage.googleapis.com/v1beta", keyUrl: "https://aistudio.google.com/apikey", note: "Free tier via AI Studio", free: true, prefer: ["flash"] },
  { id: "openai", name: "OpenAI", kind: "openai", base: "https://api.openai.com/v1", keyUrl: "https://platform.openai.com/api-keys", note: "GPT models, pay as you go", prefer: ["mini", "gpt-4o"] },
  { id: "anthropic", name: "Anthropic Claude", kind: "anthropic", base: "https://api.anthropic.com/v1", keyUrl: "https://console.anthropic.com/settings/keys", note: "Claude models, pay as you go", prefer: ["haiku", "sonnet"] },
  { id: "xai", name: "xAI Grok", kind: "openai", base: "https://api.x.ai/v1", keyUrl: "https://console.x.ai", note: "Grok models", prefer: ["mini", "fast", "grok"] },
  { id: "perplexity", name: "Perplexity", kind: "openai", base: "https://api.perplexity.ai", keyUrl: "https://www.perplexity.ai/settings/api", note: "Sonar models with web search", presetModels: ["sonar", "sonar-pro", "sonar-reasoning"], prefer: ["sonar"] },
  { id: "deepseek", name: "DeepSeek", kind: "openai", base: "https://api.deepseek.com", keyUrl: "https://platform.deepseek.com/api_keys", note: "Very low cost", prefer: ["chat"] },
  { id: "qwen", name: "Qwen (Alibaba)", kind: "openai", base: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", keyUrl: "https://bailian.console.alibabacloud.com/?apiKey=1", note: "Free quota for new accounts", prefer: ["turbo", "plus", "qwen"] },
  { id: "moonshot", name: "Kimi (Moonshot)", kind: "openai", base: "https://api.moonshot.ai/v1", keyUrl: "https://platform.moonshot.ai/console/api-keys", note: "Kimi models", prefer: ["kimi", "moonshot"] },
  { id: "mistral", name: "Mistral", kind: "openai", base: "https://api.mistral.ai/v1", keyUrl: "https://console.mistral.ai/api-keys", note: "Free experiment tier", free: true, prefer: ["small", "medium"] },
  { id: "groq", name: "Groq", kind: "openai", base: "https://api.groq.com/openai/v1", keyUrl: "https://console.groq.com/keys", note: "Fast open models, free tier", free: true, prefer: ["llama-3.3-70b", "llama", "qwen"] },
  { id: "openrouter", name: "OpenRouter", kind: "openai", base: "https://openrouter.ai/api/v1", keyUrl: "https://openrouter.ai/keys", note: "One key, hundreds of models", free: true, prefer: [":free", "flash", "mini"] },
];

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id) ?? PROVIDERS[0];

function headers(p: Provider, key: string): Record<string, string> {
  if (p.kind === "gemini") return { "x-goog-api-key": key, "content-type": "application/json" };
  if (p.kind === "anthropic")
    return { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true", "content-type": "application/json" };
  return { authorization: `Bearer ${key}`, "content-type": "application/json" };
}

/** Direct call first; on a network/CORS failure retry through the pass-through. */
async function call(p: Provider, key: string, path: string, method: "GET" | "POST", body?: unknown): Promise<Response> {
  try {
    return await fetch(p.base + path, { method, headers: headers(p, key), body: body ? JSON.stringify(body) : undefined });
  } catch (err) {
    if (!navigator.onLine) throw new Error("You're offline. AI needs a connection (or use the on-device model).");
    const res = await fetch(`${SITE}/api/ai`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: p.id, path, method, key, body }),
    }).catch(() => null);
    if (!res || res.status === 404) throw err;
    return res;
  }
}

async function fail(p: Provider, res: Response): Promise<never> {
  const text = await res.text().catch(() => "");
  if (res.status === 401 || res.status === 403) throw new Error(`${p.name} rejected that key.`);
  if (res.status === 429) throw new Error(`${p.name} rate limit or quota reached. Try again later.`);
  if (res.status === 402) throw new Error(`${p.name} says the account has no credit.`);
  throw new Error(`${p.name} error ${res.status}: ${text.slice(0, 140)}`);
}

export async function listModels(p: Provider, key: string): Promise<string[]> {
  if (p.presetModels) {
    // still verify the key with a tiny request
    const res = await call(p, key, "/chat/completions", "POST", { model: p.presetModels[0], messages: [{ role: "user", content: "hi" }], max_tokens: 1 });
    if (!res.ok) await fail(p, res);
    return p.presetModels;
  }
  const res = await call(p, key, p.kind === "gemini" ? "/models?pageSize=200" : "/models", "GET");
  if (!res.ok) await fail(p, res);
  const data = await res.json();
  let ids: string[];
  if (p.kind === "gemini") {
    ids = (data.models ?? [])
      .filter((m: { supportedGenerationMethods?: string[] }) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m: { name: string }) => m.name.replace(/^models\//, ""))
      .filter((n: string) => /^gemini/.test(n));
  } else {
    ids = (data.data ?? data.models ?? []).map((m: { id: string }) => m.id);
  }
  ids = ids.filter((n) => !/(embed|tts|whisper|audio|image|dall-e|realtime|moderation|transcribe|vision-preview|guard|search-preview|computer|robotics|live)/i.test(n));
  return rank(ids, p.prefer);
}

function rank(ids: string[], prefer: string[]) {
  const score = (n: string) => {
    const i = prefer.findIndex((f) => n.toLowerCase().includes(f));
    return (i < 0 ? 50 : i) + (/preview|exp|beta/.test(n) ? 20 : 0);
  };
  return [...new Set(ids)].sort((a, b) => score(a) - score(b) || b.localeCompare(a));
}

export async function chat(p: Provider, key: string, model: string, prompt: string, json: boolean): Promise<string> {
  if (!model) throw new Error("Pick a model in Settings → AI helper first.");
  if (p.kind === "gemini") {
    const res = await call(p, key, `/models/${model}:generateContent`, "POST", {
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, ...(json ? { responseMimeType: "application/json" } : {}) },
    });
    if (!res.ok) await fail(p, res);
    const d = await res.json();
    return d.candidates?.[0]?.content?.parts?.map((x: { text?: string }) => x.text ?? "").join("") ?? "";
  }
  const system = "You are a concise medical tutor for Indian MBBS and NEET-PG students.";
  if (p.kind === "anthropic") {
    const res = await call(p, key, "/messages", "POST", { model, max_tokens: 1200, system, messages: [{ role: "user", content: prompt }] });
    if (!res.ok) await fail(p, res);
    const d = await res.json();
    return (d.content ?? []).map((x: { text?: string }) => x.text ?? "").join("");
  }
  const res = await call(p, key, "/chat/completions", "POST", {
    model,
    temperature: 0.4,
    messages: [
      { role: "system", content: system },
      { role: "user", content: prompt },
    ],
  });
  if (!res.ok) await fail(p, res);
  const d = await res.json();
  return d.choices?.[0]?.message?.content ?? "";
}
