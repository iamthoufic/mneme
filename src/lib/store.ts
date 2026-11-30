import { useSyncExternalStore } from "react";

/** Tiny observable value, enough for app-wide state without a library. */
export function createStore<T>(initial: T) {
  let value = initial;
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(next: T | ((prev: T) => T)) {
      value = typeof next === "function" ? (next as (p: T) => T)(value) : next;
      subs.forEach((f) => f());
    },
    subscribe(f: () => void) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

export function useStore<T>(store: ReturnType<typeof createStore<T>>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

// ---------- per-device settings (never synced; API keys stay on this device) ----------
export interface Settings {
  theme: "system" | "dark" | "light";
  reminderTime: string; // "HH:MM"
  remindersOn: boolean;
  lastSubjectId?: string;
  aiProvider: "off" | "key" | "local";
  keyProvider: string;
  apiKeys: Record<string, string>;
  apiModels: Record<string, string>;
  localModel: string;
  lastNotified?: string;
  dismissedIntro?: boolean;
  sidebarCollapsed?: boolean;
  timeFormat: "12" | "24";
  mcpToken?: string;
  mcpLastSync?: number;
  mcpApplied?: string[];
  appIcon: "ember" | "sunrise" | "kiln" | "dune";
  font: "sans" | "serif" | "rounded" | "mono";
  /** index into TEXT_SIZES (appearance.ts); 2 = 100% */
  textSize: number;
}

const DEFAULTS: Settings = {
  theme: "dark",
  timeFormat: localeClock(),
  reminderTime: "07:30",
  remindersOn: false,
  aiProvider: "off",
  keyProvider: "gemini",
  apiKeys: {},
  apiModels: {},
  localModel: "Qwen3.5-4B-q4f16_1-MLC",
  appIcon: "ember",
  font: "sans",
  textSize: 2,
};

/** 12-hour if the device's locale uses it (en-IN, en-US…), otherwise 24-hour. */
function localeClock(): "12" | "24" {
  try {
    const o = new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions() as { hourCycle?: string; hour12?: boolean };
    return o.hourCycle ? (o.hourCycle === "h11" || o.hourCycle === "h12" ? "12" : "24") : o.hour12 ? "12" : "24";
  } catch {
    return "12";
  }
}

function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem("mneme.settings") || "{}");
    // v1 stored a single Gemini key
    if (raw.aiProvider === "gemini") {
      raw.aiProvider = "key";
      raw.keyProvider = "gemini";
      raw.apiKeys = { gemini: raw.geminiKey ?? "" };
      raw.apiModels = { gemini: raw.geminiModel ?? "" };
    }
    // older builds offered smaller models; move everyone to the current default
    if (typeof raw.localModel === "string" && !raw.localModel.startsWith("Qwen3.5")) delete raw.localModel;
    if (!["ember", "sunrise", "kiln", "dune"].includes(raw.appIcon)) delete raw.appIcon;
    delete raw.geminiKey;
    delete raw.geminiModel;
    return { ...DEFAULTS, ...raw };
  } catch {
    return DEFAULTS;
  }
}

export const settings = createStore<Settings>(load());
settings.subscribe(() => {
  try {
    localStorage.setItem("mneme.settings", JSON.stringify(settings.get()));
  } catch {
    /* private mode: settings live for this session only */
  }
});

export const setSetting = <K extends keyof Settings>(k: K, v: Settings[K]) => settings.set((s) => ({ ...s, [k]: v }));
