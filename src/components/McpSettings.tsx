import { Copy, Zap } from "lucide-react";
import { openConnectorUrl } from "../lib/mcp";
import { toast } from "./ui";

const LOGOS = import.meta.glob("../assets/ai/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const logo = (id: string) =>
  (LOGOS[`../assets/ai/${id}.svg`] ?? "").replace(/ height="1em"/, ' height="18"').replace(/ width="1em"/, ' width="18"').replace(/<title>.*?<\/title>/, "");

const copy = async (text: string, what: string) => {
  try {
    await navigator.clipboard.writeText(text);
    toast(`${what} copied`);
  } catch {
    toast("Copy failed. Select the text and copy it manually.");
  }
};

const STEPS: { id: string; name: string; steps: string }[] = [
  { id: "anthropic", name: "Claude", steps: "Settings → Connectors → Add custom connector → paste the link." },
  { id: "openai", name: "ChatGPT", steps: "Settings → Apps & Connectors → Advanced → turn on Developer mode → Create → paste the link." },
  { id: "gemini", name: "Gemini CLI, Cursor, others", steps: "Add an MCP server with this URL (config below)." },
];

const PROMPTS = [
  "Make 10 NEET-PG MCQs on Otosclerosis with explanations and send them to Mneme.",
  "Turn these notes into 12 Mneme flashcards: (paste your notes)",
  "Make Mneme flashcards on drugs of choice in Pharmacology.",
];

// Only Quick connect is offered: the assistant writes flashcards and MCQs and replies with an
// import link, so no study data is stored on the server. The private-link backend (lib/mcp.ts,
// api/mcp-sync.ts, src/server/vault.ts) is kept but not exposed in the app.
export function McpSettings() {
  const quick = openConnectorUrl();
  const config = JSON.stringify({ mcpServers: { mneme: { url: quick } } }, null, 2);

  return (
    <div className="stack" style={{ gap: 16 }}>
      <p className="small muted" style={{ margin: 0 }}>
        Use your <strong>ChatGPT, Claude or Gemini</strong> plan with Mneme. Ask your assistant for flashcards or MCQs and it sends them here.
      </p>

      <div className="key-box">
        <div className="between" style={{ marginBottom: 6 }}>
          <strong className="key-title">
            <Zap size={16} /> Quick connect
          </strong>
          <span className="tag done">Works now</span>
        </div>
        <p className="small muted" style={{ margin: "0 0 10px" }}>
          Your assistant writes <strong>flashcards and MCQs</strong> and replies with a link. Open the link and the set lands in Mneme, ready to review.
          It can't see or change anything already in Mneme.
        </p>
        <div className="link-row">
          <code className="link-code">{quick}</code>
          <button className="btn sm" onClick={() => copy(quick, "Link")}>
            <Copy size={14} /> Copy
          </button>
        </div>
      </div>

      <div className="connect-steps">
        {STEPS.map((s) => (
          <div key={s.id} className="cstep">
            <span className="mono logo" aria-hidden dangerouslySetInnerHTML={{ __html: logo(s.id) }} />
            <span>
              <strong>{s.name}</strong>
              <span className="muted small"> {s.steps}</span>
            </span>
          </div>
        ))}
      </div>
      <div className="key-box">
        <div className="between" style={{ marginBottom: 8 }}>
          <strong style={{ fontSize: 14 }}>MCP config</strong>
          <button className="btn ghost sm" onClick={() => copy(config, "Config")}>
            <Copy size={14} /> Copy
          </button>
        </div>
        <pre className="config">{config}</pre>
      </div>
      <div>
        <div className="eyebrow" style={{ marginBottom: 8 }}>Try asking</div>
        <div className="prompts">
          {PROMPTS.map((p) => (
            <button key={p} className="prompt" onClick={() => copy(p, "Prompt")}>
              “{p}”
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
