// Pass-through for AI providers that block direct browser calls (CORS).
// The user's key arrives in the request body and is forwarded to the provider only.
// Nothing is logged or stored. Only the providers listed here can be reached.
export const config = { runtime: "edge" };

const BASES: Record<string, string> = {
  gemini: "https://generativelanguage.googleapis.com/v1beta",
  openai: "https://api.openai.com/v1",
  anthropic: "https://api.anthropic.com/v1",
  xai: "https://api.x.ai/v1",
  perplexity: "https://api.perplexity.ai",
  deepseek: "https://api.deepseek.com",
  qwen: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
  moonshot: "https://api.moonshot.ai/v1",
  mistral: "https://api.mistral.ai/v1",
  groq: "https://api.groq.com/openai/v1",
  openrouter: "https://openrouter.ai/api/v1",
};

const PATH_OK = /^\/(models(\?pageSize=\d+)?|models\/[\w.\-:]+:generateContent|chat\/completions|messages)$/;

// The website calls this from its own origin; the Android app calls it from https://localhost.
const APP_ORIGINS = new Set(["https://localhost", "http://localhost", "capacitor://localhost"]);
const cors = (req: Request): Record<string, string> => {
  const o = req.headers.get("origin") ?? "";
  return APP_ORIGINS.has(o)
    ? { "access-control-allow-origin": o, "access-control-allow-methods": "POST, OPTIONS", "access-control-allow-headers": "content-type", "access-control-max-age": "86400", vary: "origin" }
    : {};
};

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  let input: { provider?: string; path?: string; method?: string; key?: string; body?: unknown };
  try {
    input = await req.json();
  } catch {
    return new Response("Bad JSON", { status: 400, headers: cors(req) });
  }
  const base = BASES[input.provider ?? ""];
  const path = input.path ?? "";
  if (!base || !PATH_OK.test(path) || typeof input.key !== "string" || input.key.length > 400) {
    return new Response("Not allowed", { status: 400, headers: cors(req) });
  }
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (input.provider === "gemini") headers["x-goog-api-key"] = input.key;
  else if (input.provider === "anthropic") {
    headers["x-api-key"] = input.key;
    headers["anthropic-version"] = "2023-06-01";
  } else headers.authorization = `Bearer ${input.key}`;
  if (input.provider === "openrouter") {
    headers["HTTP-Referer"] = "https://mneme-notes.vercel.app";
    headers["X-Title"] = "Mneme";
  }

  const method = input.method === "GET" ? "GET" : "POST";
  const upstream = await fetch(base + path, { method, headers, body: method === "POST" ? JSON.stringify(input.body ?? {}) : undefined });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "cache-control": "no-store", ...cors(req) },
  });
}
