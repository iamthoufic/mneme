import { useEffect, useState } from "react";
import { Copy, Eye, EyeOff, Link2, RefreshCw, Power, Zap, Lock } from "lucide-react";
import { settings, useStore } from "../lib/store";
import { connectorUrl, createConnector, mcpStatus, mcpStorage, openConnectorUrl, probeConnector, syncConnector, turnOffConnector } from "../lib/mcp";
import { toast } from "./ui";

const LOGOS = import.meta.glob("../assets/ai/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const logo = (id: string) =>
  (LOGOS[`../assets/ai/${id}.svg`] ?? "").replace(/ height="1em"/, ' height="18"').replace(/ width="1em"/, ' width="18"').replace(/<title>.*?<\/title>/, "");

function ago(ts?: number) {
  if (!ts) return "never";
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}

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

const PROMPTS_OPEN = [
  "Make 10 NEET-PG MCQs on Otosclerosis with explanations and send them to Mneme.",
  "Turn these notes into 12 Mneme flashcards: (paste your notes)",
  "Make Mneme flashcards on drugs of choice in Pharmacology.",
];
const PROMPTS_FULL = [
  "Make 8 exam-style flashcards for each topic I studied this week.",
  "What's overdue in Mneme today? Quiz me on those topics.",
  "Read my notes on Otosclerosis and add the high-yield points I'm missing.",
  "I studied Cardiac cycle and Heart sounds in Physiology today; add them.",
];

export function McpSettings() {
  const { mcpToken, mcpLastSync } = useStore(settings);
  const status = useStore(mcpStatus);
  const storage = useStore(mcpStorage);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    probeConnector();
  }, []);
  const quick = openConnectorUrl();
  const url = mcpToken ? connectorUrl(mcpToken) : "";
  const masked = url ? url.replace(/(token=mn_.{4}).+(.{4})$/, "$1••••••••••••••••$2") : "";
  const active = url || quick;
  const config = JSON.stringify({ mcpServers: { mneme: { url: active } } }, null, 2);

  const create = async () => {
    setBusy(true);
    try {
      const t = await createConnector();
      if (t) setShow(true);
      return t;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <p className="small muted" style={{ margin: 0 }}>
        Use your <strong>ChatGPT, Claude or Gemini</strong> plan with Mneme. Ask your assistant for flashcards or MCQs and it sends them here.
      </p>

      {/* quick connect: works on every deployment, no storage needed */}
      <div className="key-box">
        <div className="between" style={{ marginBottom: 6 }}>
          <strong className="key-title">
            <Zap size={16} /> Quick connect
          </strong>
          <span className="tag done">Works now</span>
        </div>
        <p className="small muted" style={{ margin: "0 0 10px" }}>
          Your assistant writes <strong>flashcards and MCQs</strong> and replies with a link. Open the link and the set lands in Mneme, ready to review.
        </p>
        <div className="link-row">
          <code className="link-code">{quick}</code>
          <button className="btn sm" onClick={() => copy(quick, "Link")}>
            <Copy size={14} /> Copy
          </button>
        </div>
      </div>

      {/* private link: needs storage on the hosting account */}
      {!mcpToken ? (
        <div className="key-box">
          <div className="between" style={{ marginBottom: 6 }}>
            <strong className="key-title">
              <Lock size={16} /> Private link
            </strong>
            {storage === false && <span className="tag">Not set up</span>}
          </div>
          <p className="small muted" style={{ margin: "0 0 12px" }}>
            Also lets your assistant <strong>read your topics and notes</strong>, add topics and tick revisions. Stored encrypted; only the link can open it.
          </p>
          {storage === false ? (
            <p className="small" style={{ margin: 0 }}>
              <strong>Needs a free database on the hosting account.</strong>{" "}
              <span className="muted">In Vercel: Storage, Upstash for Redis, connect it to this project, then redeploy. Quick connect works meanwhile.</span>
            </p>
          ) : (
            <button className="btn primary" onClick={create} disabled={busy || storage === null}>
              <Link2 size={16} /> {busy ? "Creating…" : storage === null ? "Checking…" : "Create private link"}
            </button>
          )}
          {status.state === "error" && (
            <p className="small" style={{ margin: "10px 0 0", color: "var(--overdue)" }}>
              {status.message}
            </p>
          )}
        </div>
      ) : (
        <div className="key-box">
          <div className="between" style={{ marginBottom: 10 }}>
            <strong style={{ fontSize: 15 }}>Your private link</strong>
            <span className="small muted">
              {status.state === "syncing" ? "Syncing…" : status.state === "error" || status.state === "unavailable" ? status.message : `Synced ${ago(mcpLastSync)}`}
              {status.applied ? ` · ${status.applied} change${status.applied > 1 ? "s" : ""} from your AI added` : ""}
            </span>
          </div>
          <div className="link-row">
            <code className="link-code">{show ? url : masked}</code>
            <button className="icon-btn" onClick={() => setShow((x) => !x)} aria-label={show ? "Hide link" : "Show link"}>
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
            <button className="btn sm" onClick={() => copy(url, "Link")}>
              <Copy size={14} /> Copy
            </button>
          </div>
          <p className="small muted" style={{ margin: "10px 0 0" }}>
            <strong>Keep it private:</strong> anyone with this link can read and add to your study data.
          </p>
          <div className="hstack" style={{ marginTop: 12 }}>
            <button className="btn sm" onClick={() => syncConnector()}>
              <RefreshCw size={14} /> Sync now
            </button>
            <button
              className="btn sm"
              onClick={async () => {
                if (await create()) toast("New link created. The old one no longer works.");
              }}
            >
              <Link2 size={14} /> New link
            </button>
            <button
              className="btn sm ghost danger"
              onClick={async () => {
                await turnOffConnector();
                toast("Private link turned off and its data erased");
              }}
            >
              <Power size={14} /> Turn off
            </button>
          </div>
        </div>
      )}

      {
        <>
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
            <pre className="config">{show || !url ? config : config.replace(url, masked)}</pre>
          </div>
          <div>
            <div className="eyebrow" style={{ marginBottom: 8 }}>Try asking</div>
            <div className="prompts">
              {(mcpToken ? PROMPTS_FULL : PROMPTS_OPEN).map((p) => (
                <button key={p} className="prompt" onClick={() => copy(p, "Prompt")}>
                  “{p}”
                </button>
              ))}
            </div>
          </div>
        </>
      }
    </div>
  );
}
