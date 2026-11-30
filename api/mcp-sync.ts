// The Mneme app talks to its own connector here.
//  POST { token, snapshot, ack: string[] }  -> stores the snapshot, drops acknowledged ops, returns pending ops
//  POST { token, check: true }              -> just returns pending ops
//  DELETE { token }                          -> turns the connection off and erases its data
import { openVault, TOKEN_RE, vaultAvailable } from "../src/server/vault";
import type { Snapshot } from "../src/server/types";

export const config = { runtime: "edge" };

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async function handler(req: Request): Promise<Response> {
  // GET: can this deployment store private connections? The app asks before creating a link.
  if (req.method === "GET") return json({ storage: vaultAvailable() });
  if (!vaultAvailable()) return json({ error: "not_configured" }, 503);
  if (req.method !== "POST" && req.method !== "DELETE") return json({ error: "method" }, 405);

  let input: { token?: string; snapshot?: Snapshot; ack?: string[]; check?: boolean };
  try {
    input = await req.json();
  } catch {
    return json({ error: "bad_json" }, 400);
  }
  if (!TOKEN_RE.test(input.token ?? "")) return json({ error: "bad_token" }, 401);
  const vault = await openVault(input.token!);

  if (req.method === "DELETE") {
    await vault.remove();
    return json({ ok: true });
  }

  const current = await vault.read();
  const acked = new Set(input.ack ?? []);
  const ops = current.ops.filter((o) => !acked.has(o.id));

  if (input.snapshot) {
    const s = input.snapshot;
    if (s.v !== 1 || !Array.isArray(s.topics) || !Array.isArray(s.cards) || !Array.isArray(s.subjects)) return json({ error: "bad_snapshot" }, 400);
    // ops the app hasn't applied yet must stay visible to the assistant: keep the server's view of them
    await vault.write({ snapshot: ops.length && current.snapshot ? mergePending(s, current.snapshot, ops) : s, ops });
  } else if (acked.size) {
    await vault.write({ snapshot: current.snapshot, ops });
  }
  return json({ ops });
}

/** Keep cards/topics created by unapplied ops in the stored snapshot. */
function mergePending(fresh: Snapshot, prev: Snapshot, ops: { type: string; topicId?: string; cards?: { id: string }[]; topics?: { id: string }[] }[]): Snapshot {
  const cardIds = new Set(fresh.cards.map((c) => c.id));
  const topicIds = new Set(fresh.topics.map((t) => t.id));
  const wantCards = new Set(ops.flatMap((o) => (o.cards ?? []).map((c) => c.id)));
  const wantTopics = new Set(ops.flatMap((o) => (o.topics ?? []).map((t) => t.id)));
  return {
    ...fresh,
    cards: [...fresh.cards, ...prev.cards.filter((c) => wantCards.has(c.id) && !cardIds.has(c.id))],
    topics: [...fresh.topics, ...prev.topics.filter((t) => wantTopics.has(t.id) && !topicIds.has(t.id))],
  };
}
