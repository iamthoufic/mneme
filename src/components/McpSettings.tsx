import { useState } from "react";
import { Copy, Eye, EyeOff, Link2, RefreshCw, Power } from "lucide-react";
import { settings, useStore } from "../lib/store";
import { connectorUrl, createConnector, mcpStatus, syncConnector, turnOffConnector } from "../lib/mcp";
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

const PROMPTS = [
  "Make 8 exam-style flashcards for each topic I studied this week.",
  "What's overdue in Mneme today? Quiz me on those topics.",
  "Read my notes on Otosclerosis and add the high-yield points I'm missing.",
  "I studied Cardiac cycle and Heart sounds in Physiology today; add them.",
];

export function McpSettings() {
  const { mcpToken, mcpLastSync } = useStore(settings);
  const status = useStore(mcpStatus);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const url = mcpToken ? connectorUrl(mcpToken) : "";
  const masked = url ? url.replace(/(token=mn_.{4}).+(.{4})$/, "$1••••••••••••••••$2") : "";
  const config = JSON.stringify({ mcpServers: { mneme: { url } } }, null, 2);

  const create = async () => {
    setBusy(true);
    try {
      await createConnector();
      setShow(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack" style={{ gap: 16 }}>
      <p className="small muted" style={{ margin: 0 }}>
        Connect Claude, ChatGPT, Gemini or any app that supports MCP. Your assistant can read your topics and notes, then add flashcards, topics and notes or tick revisions. Changes
        appear here the next time Mneme is open. This also lets you use a ChatGPT or Claude subscription instead of an API key.
      </p>

      {status.state === "unavailable" && (
        <div className="key-box small">
          <strong>The connector isn't switched on for this site yet.</strong>
          <div className="muted" style={{ marginTop: 4 }}>It needs a small free database on the hosting account. Once that is added, this works without any sign-in.</div>
        </div>
      )}

      {!mcpToken ? (
        <div>
          <button className="btn primary" onClick={create} disabled={busy}>
            <Link2 size={16} /> {busy ? "Creating…" : "Create connection link"}
          </button>
        </div>
      ) : (
        <div className="key-box">
          <div className="between" style={{ marginBottom: 10 }}>
            <strong style={{ fontSize: 15 }}>Your private connection link</strong>
            <span className="small muted">
              {status.state === "syncing" ? "Syncing…" : status.state === "error" ? status.message : `Synced ${ago(mcpLastSync)}`}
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
            Anyone with this link can read and add to your study data, so keep it private. Your data is stored encrypted and only this link can open it.
          </p>
          <div className="hstack" style={{ marginTop: 12 }}>
            <button className="btn sm" onClick={() => syncConnector()}>
              <RefreshCw size={14} /> Sync now
            </button>
            <button
              className="btn sm"
              onClick={async () => {
                await create();
                toast("New link created. The old one no longer works.");
              }}
            >
              <Link2 size={14} /> New link
            </button>
            <button
              className="btn sm ghost danger"
              onClick={async () => {
                await turnOffConnector();
                toast("Connection turned off and its data erased");
              }}
            >
              <Power size={14} /> Turn off
            </button>
          </div>
        </div>
      )}

      {mcpToken && (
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
            <pre className="config">{show ? config : config.replace(url, masked)}</pre>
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
        </>
      )}
    </div>
  );
}
