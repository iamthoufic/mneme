import { useNavigate } from "react-router-dom";
import { KeyRound, Cpu, Sparkles } from "lucide-react";
import { aiState, loadLocal, localProgress, LOCAL_MODELS, type AiState } from "../lib/ai";
import { createStore, settings, useStore } from "../lib/store";
import { Modal, toast } from "./ui";
import { isNative } from "../lib/native";

const gate = createStore<AiState | null>(null);

/** Returns true if AI can run now; otherwise explains what is missing. */
export function requireAi(): boolean {
  const s = aiState();
  if (s === "ready") return true;
  gate.set(s);
  return false;
}

export function AiGate() {
  const state = useStore(gate);
  const prog = useStore(localProgress);
  const { localModel } = useStore(settings);
  const nav = useNavigate();
  if (!state) return null;
  const close = () => gate.set(null);
  const model = LOCAL_MODELS.find((m) => m.id === localModel) ?? LOCAL_MODELS[0];
  const goSettings = () => {
    close();
    nav("/settings#ai");
  };

  return (
    <Modal onClose={close} className="sm">
      <div className="cell-head">
        <span className="ic">{state === "needs-download" ? <Cpu size={18} /> : state === "needs-key" ? <KeyRound size={18} /> : <Sparkles size={18} />}</span>
        <h3>
          {state === "off" && "Turn on the AI helper"}
          {state === "needs-key" && "Add an API key"}
          {state === "no-webgpu" && "On-device AI can't run here"}
          {state === "needs-download" && "Download the on-device model"}
        </h3>
      </div>
      <p className="muted" style={{ margin: "10px 0 18px" }}>
        {state === "off" && "AI drafts flashcards and high-yield points for you. Paste a key from Gemini, OpenAI, Claude, Grok, DeepSeek and others, or run a small model on this device."}
        {state === "needs-key" && "Pick a provider in Settings and paste its key. Gemini, Groq, Mistral and OpenRouter have free tiers. The key is saved only on this device."}
        {state === "no-webgpu" && (isNative ? "On-device models don't run in the Android app yet. Switch to an API key or Connect AI app." : "This browser has no WebGPU. Use recent Chrome or Edge, or switch to an API key.")}
        {state === "needs-download" && `${model.label} is ${model.size}. It downloads once, then works offline. Use Wi-Fi.`}
      </p>
      {prog && (
        <div className="stack" style={{ gap: 6, marginBottom: 16 }}>
          <div className="progress">
            <i style={{ width: `${prog.progress * 100}%` }} />
          </div>
          <span className="small muted">{Math.round(prog.progress * 100)}% downloaded</span>
        </div>
      )}
      <div className="hstack" style={{ justifyContent: "flex-end" }}>
        <button className="btn ghost" onClick={close}>
          Not now
        </button>
        {state === "needs-download" ? (
          <button
            className="btn primary"
            disabled={!!prog}
            onClick={() =>
              loadLocal()
                .then(() => {
                  close();
                  toast("Model ready. Tap the AI button again.");
                })
                .catch((e) => (localProgress.set(null), toast(e.message)))
            }
          >
            {prog ? "Downloading…" : "Download now"}
          </button>
        ) : (
          <button className="btn primary" onClick={goSettings}>
            Open AI settings
          </button>
        )}
      </div>
    </Modal>
  );
}
