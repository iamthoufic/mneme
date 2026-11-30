// Server-side storage for MCP connections.
// The connection secret lives only in the user's browser and in the AI app they connected.
// The server never stores it: records are keyed by a hash of it and encrypted with a key derived from it,
// so the database alone cannot read anyone's study data.
import type { Vault } from "./types";

const enc = new TextEncoder();
const dec = new TextDecoder();

const b64u = (bytes: ArrayBuffer | Uint8Array) => {
  const u = new Uint8Array(bytes);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
};
const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

export const TOKEN_RE = /^mn_[A-Za-z0-9_-]{40,64}$/;

async function derive(token: string) {
  const raw = await crypto.subtle.importKey("raw", enc.encode(token), "HKDF", false, ["deriveBits", "deriveKey"]);
  const idBits = await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: enc.encode("mneme-id"), info: new Uint8Array() }, raw, 256);
  const key = await crypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("mneme-key"), info: new Uint8Array() },
    raw,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { id: `mneme:${b64u(idBits)}`, key };
}

// ---------- key-value store: Upstash Redis REST (what Vercel's Redis / KV integration provides) ----------
function kvConfig() {
  const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
  const url = env.KV_REST_API_URL ?? env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN ?? env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

export const vaultAvailable = () => kvConfig() !== null;

async function kv(cmd: (string | number)[]): Promise<unknown> {
  const c = kvConfig();
  if (!c) throw new Error("not_configured");
  const res = await fetch(c.url, { method: "POST", headers: { authorization: `Bearer ${c.token}` }, body: JSON.stringify(cmd) });
  if (!res.ok) throw new Error(`store ${res.status}`);
  return ((await res.json()) as { result: unknown }).result;
}

const TTL = 60 * 60 * 24 * 120; // forgotten after 120 days without use

export async function openVault(token: string) {
  const { id, key } = await derive(token);

  async function read(): Promise<Vault> {
    const stored = (await kv(["GET", id])) as string | null;
    if (!stored) return { snapshot: null, ops: [] };
    const [iv, data] = stored.split(".");
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64u(iv) }, key, unb64u(data));
    return JSON.parse(dec.decode(plain)) as Vault;
  }

  async function write(v: Vault) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(JSON.stringify(v)));
    await kv(["SET", id, `${b64u(iv)}.${b64u(data)}`, "EX", TTL]);
  }

  async function remove() {
    await kv(["DEL", id]);
  }

  return { read, write, remove };
}
