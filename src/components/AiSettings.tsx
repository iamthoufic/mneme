import { useState } from "react";
import { Check, Cpu, Download, ExternalLink, KeyRound } from "lucide-react";
import { settings, setSetting, useStore, type Settings as S } from "../lib/store";
import { hasWebGPU, loadLocal, localProgress, LOCAL_MODELS } from "../lib/ai";
import { listModels, providerById, PROVIDERS } from "../lib/providers";
import { toast } from "./ui";
import { McpSettings } from "./McpSettings";
import { isNative } from "../lib/native";

// Provider logos from Lobe Icons (MIT, github.com/lobehub/lobe-icons). Shown only to identify each service.
const LOGOS = import.meta.glob("../assets/ai/*.svg", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const logo = (id: string) => LOGOS[`../assets/ai/${id}.svg`]?.replace(/ height="1em"/, ' height="20"').replace(/ width="1em"/, ' width="20"').replace(/<title>.*?<\/title>/, "");

function Logo({ id, on }: { id: string; on?: boolean }) {
  const svg = logo(id);
  return <span className={`mono logo ${on ? "on" : ""}`} aria-hidden dangerouslySetInnerHTML={svg ? { __html: svg } : undefined} />;
}

export function AiSettings() {
  const s = useStore(settings);
  const prog = useStore(localProgress);
  const [models, setModels] = useState<Record<string, string[]>>({});
  const [checking, setChecking] = useState(false);
  const [view, setView] = useState<S["aiProvider"] | "mcp">(s.aiProvider);
  const p = providerById(s.keyProvider);
  const key = s.apiKeys[p.id] ?? "";
  const model = s.apiModels[p.id] ?? "";
  const list = models[p.id] ?? (model ? [model] : []);

  const setKey = (v: string) => setSetting("apiKeys", { ...s.apiKeys, [p.id]: v.trim() });
  const setModel = (v: string) => setSetting("apiModels", { ...s.apiModels, [p.id]: v });

  const check = async () => {
    setChecking(true);
    try {
      const m = await listModels(p, key);
      setModels((x) => ({ ...x, [p.id]: m }));
      if (!model || !m.includes(model)) setModel(m[0] ?? "");
      toast(`${p.name} key works · ${m.length} models`);
    } catch (e) {
      toast((e as Error).message);
    } finally {
      setChecking(false);
    }
  };

  return (
    <>
      <div className="seg" style={{ alignSelf: "flex-start" }}>
        {(
          [
            ["off", "Off"],
            ["key", "API key"],
            ["local", "On-device"],
            ["mcp", "Connect AI app"],
          ] as [S["aiProvider"] | "mcp", string][]
        ).map(([v, label]) => (
          <button
            key={v}
            className={view === v ? "on" : ""}
            onClick={() => {
              setView(v);
              if (v !== "mcp") setSetting("aiProvider", v);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {view === "mcp" && <McpSettings />}

      {view === "key" && (
        <div className="stack" style={{ gap: 16 }}>
          <div className="prov-grid" role="radiogroup" aria-label="AI provider">
            {PROVIDERS.map((x) => {
              const on = x.id === p.id;
              return (
                <button key={x.id} role="radio" aria-checked={on} className={`prov ${on ? "on" : ""}`} onClick={() => setSetting("keyProvider", x.id)}>
                  <Logo id={x.id} on={on} />
                  <span className="prov-text">
                    <span className="prov-name">
                      {x.name}
                      {s.apiKeys[x.id] && <Check size={13} strokeWidth={3} className="has-key" aria-label="key saved" />}
                    </span>
                    <span className="prov-note">{x.note}</span>
                  </span>
                  {x.free && <span className="free">Free</span>}
                </button>
              );
            })}
          </div>

          <div className="key-box">
            <div className="between" style={{ marginBottom: 10 }}>
              <strong style={{ fontSize: 15 }}>{p.name} key</strong>
              <a className="btn ghost sm" href={p.keyUrl} target="_blank" rel="noreferrer">
                Get a key <ExternalLink size={14} />
              </a>
            </div>
            <div className="hstack">
              <div style={{ position: "relative", flex: "1 1 280px" }}>
                <KeyRound size={16} style={{ position: "absolute", left: 14, top: 15, color: "var(--muted)" }} />
                <input
                  className="input"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  style={{ paddingLeft: 40 }}
                  placeholder={`Paste your ${p.name} API key`}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                />
              </div>
              <button className="btn" disabled={!key || checking} onClick={check}>
                {checking ? "Checking…" : "Check key"}
              </button>
            </div>
            {list.length > 0 && (
              <label className="field" style={{ marginTop: 12 }}>
                <span>Model</span>
                <select className="select" value={model} onChange={(e) => setModel(e.target.value)}>
                  {list.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            )}
            <p className="muted small" style={{ margin: "12px 0 0" }}>
              Saved only on this device. It is sent to the provider you pick when you use AI. If that provider blocks direct browser calls, the request passes through Mneme's server, which doesn't store or log it. ChatGPT Plus, Claude Pro and Gemini app plans (including student offers) don't include API access; these keys are separate.
            </p>
          </div>
        </div>
      )}

      {view === "local" &&
        (!hasWebGPU() ? (
          <p className="muted">{isNative ? "On-device models need WebGPU, which the Android app doesn't have yet. Use an API key or Connect AI app, or the website in Chrome." : "This browser has no WebGPU, so on-device models can't run. Use recent Chrome or Edge, or an API key."}</p>
        ) : (
          <div className="stack">
            <p className="small muted" style={{ margin: 0 }}>
              <strong>Qwen 3.5</strong> runs inside your browser: one download, then <strong>offline and private</strong>. It writes flashcards, MCQs and answers, sticks to your notes and
              skips facts it isn't sure of. Still, <strong>check every card</strong> against your textbook. It works alongside Connect AI app.
            </p>
            <div className="themes">
              {LOCAL_MODELS.map((m) => (
                <button key={m.id} className={`theme-card ${s.localModel === m.id ? "on" : ""}`} onClick={() => setSetting("localModel", m.id)}>
                  <span className="label">
                    <Cpu size={16} /> {m.label}
                    <span className="tick">{s.localModel === m.id && <Check size={12} strokeWidth={3.5} />}</span>
                  </span>
                  <span className="small muted" style={{ padding: "0 2px" }}>
                    <strong>{m.size}</strong> · {m.note}
                  </span>
                </button>
              ))}
            </div>
            <div className="hstack">
              <button className="btn" disabled={!!prog} onClick={() => loadLocal().then(() => toast("Model ready")).catch((e) => (localProgress.set(null), toast(e.message)))}>
                <Download size={16} /> {prog ? "Downloading…" : "Download & load"}
              </button>
              {prog && <span className="muted small">{Math.round(prog.progress * 100)}%</span>}
            </div>
            {prog && (
              <div className="progress">
                <i style={{ width: `${prog.progress * 100}%` }} />
              </div>
            )}
          </div>
        ))}
    </>
  );
}
