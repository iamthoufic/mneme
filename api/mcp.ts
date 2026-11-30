// MCP endpoint that AI apps connect to: https://<site>/api/mcp?token=mn_...
import { handleBody } from "../src/server/mcp";
import { openVault, TOKEN_RE, vaultAvailable } from "../src/server/vault";

export const config = { runtime: "edge" };

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, content-type, accept, mcp-protocol-version, mcp-session-id",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Max-Age": "86400",
};

const reply = (body: unknown, status = 200, extra: Record<string, string> = {}) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { ...(body === null ? {} : { "Content-Type": "application/json" }), "Cache-Control": "no-store", ...CORS, ...extra },
  });
const rpcError = (code: number, message: string) => ({ jsonrpc: "2.0", id: null, error: { code, message } });

const newId = () => crypto.randomUUID().replace(/-/g, "");

export default async function handler(req: Request): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") {
    // Stateless server: no server-to-client stream.
    return reply(rpcError(-32000, "Method not allowed. Send JSON-RPC messages with POST."), 405, { Allow: "POST, OPTIONS" });
  }
  const url = new URL(req.url);
  const auth = req.headers.get("authorization");
  const token = (auth?.startsWith("Bearer ") ? auth.slice(7) : null) ?? url.searchParams.get("token") ?? "";
  // Without a private link (or without storage on this deployment) the connector still works in
  // open mode: the assistant writes flashcards/MCQs and gets an import link back.
  const open = !token || !vaultAvailable();
  if (!open && !TOKEN_RE.test(token)) {
    return reply(rpcError(-32001, "Missing or invalid Mneme connection link."), 401, { "WWW-Authenticate": 'Bearer realm="mneme"' });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return reply(rpcError(-32700, "Parse error"), 400);
  }

  const origin = url.origin;
  const none = async () => ({ snapshot: null, ops: [] });
  const vault = open ? { read: none, write: async () => {} } : await openVault(token);
  try {
    const out = await handleBody(body, { mode: open ? "open" : "full", origin, load: vault.read, save: vault.write, now: () => Date.now(), newId });
    return out === null ? reply(null, 202) : reply(out);
  } catch {
    return reply(rpcError(-32603, "Internal error"), 500);
  }
}
