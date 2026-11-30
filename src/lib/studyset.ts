// A study set: flashcards and/or MCQs made by an AI (in Mneme, or in ChatGPT/Claude through the
// MCP connector). Sets travel inside an import link (/import#d=...), compressed, so they reach the
// app without any server storage. Shared by the app and the MCP server.

export interface StudyCard {
  /** question (for an MCQ, the stem) */
  front: string;
  /** answer (for an MCQ, the correct option's text) */
  back: string;
  /** MCQ only: 2–6 options */
  options?: string[];
  /** MCQ only: index of the correct option */
  answer?: number;
  /** why the answer is right; for MCQs, why the others are wrong */
  explain?: string;
}

export interface StudySet {
  v: 1;
  title: string;
  subject?: string;
  cards: StudyCard[];
}

export const MAX_CARDS = 40;
const s = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Parse an answer given as 0-based index, 1-based number, letter ("B") or the option text. */
function answerIndex(raw: unknown, options: string[]): number {
  if (typeof raw === "number" && Number.isInteger(raw)) return raw >= 0 && raw < options.length ? raw : raw - 1;
  const t = s(raw, 400);
  if (/^[A-Fa-f]$/.test(t)) return t.toUpperCase().charCodeAt(0) - 65;
  if (/^\d$/.test(t)) return Number(t) - 1;
  return options.findIndex((o) => o.toLowerCase() === t.toLowerCase());
}

/** Validate anything that claims to be a card; returns null if it is unusable. */
export function cleanCard(raw: unknown): StudyCard | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const front = s(r.front ?? r.question ?? r.q ?? r.stem, 600);
  const explain = s(r.explain ?? r.explanation ?? r.why, 1200) || undefined;
  const opts = Array.isArray(r.options) ? r.options.map((o) => s(o, 300).replace(/^[A-Fa-f][).:]\s+/, "")).filter(Boolean).slice(0, 6) : [];
  if (opts.length >= 2) {
    const answer = answerIndex(r.answer ?? r.correct ?? r.answer_index, opts);
    if (!front || answer < 0 || answer >= opts.length) return null;
    return { front, back: opts[answer], options: opts, answer, explain };
  }
  const back = s(r.back ?? r.answer ?? r.a, 1200);
  return front && back ? { front, back, explain } : null;
}

export function cleanSet(raw: unknown): StudySet {
  const r = (raw ?? {}) as Record<string, unknown>;
  const cards = (Array.isArray(r.cards) ? r.cards : []).map(cleanCard).filter((c): c is StudyCard => !!c).slice(0, MAX_CARDS);
  return { v: 1, title: s(r.title, 160) || "Study set", subject: s(r.subject, 80) || undefined, cards };
}

export const isMcq = (c: { options?: string[] }) => (c.options?.length ?? 0) >= 2;

// ---------- link encoding: deflate-raw + base64url ----------
const b64u = (u: Uint8Array) => {
  let out = "";
  for (let i = 0; i < u.length; i += 0x8000) out += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(out).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unb64u = (t: string) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));

async function pipe(data: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const res = new Response(new Blob([data as BlobPart]).stream().pipeThrough(stream));
  return new Uint8Array(await res.arrayBuffer());
}

export async function encodeSet(set: StudySet): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(set));
  if (typeof CompressionStream === "undefined") return `j${b64u(json)}`;
  return `z${b64u(await pipe(json, new CompressionStream("deflate-raw")))}`;
}

export async function decodeSet(code: string): Promise<StudySet> {
  const body = unb64u(code.slice(1));
  const bytes = code[0] === "z" ? await pipe(body, new DecompressionStream("deflate-raw")) : body;
  return cleanSet(JSON.parse(new TextDecoder().decode(bytes)));
}

export const importLink = (origin: string, code: string) => `${origin}/import#d=${code}`;
