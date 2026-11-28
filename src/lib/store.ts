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
  aiProvider: "off" | "gemini" | "local";
  geminiKey: string;
  geminiModel: string;
  localModel: string;
  lastNotified?: string;
  dismissedIntro?: boolean;
  sidebarCollapsed?: boolean;
}

const DEFAULTS: Settings = {
  theme: "dark",
  reminderTime: "07:30",
  remindersOn: false,
  aiProvider: "off",
  geminiKey: "",
  geminiModel: "",
  localModel: "Qwen2.5-1.5B-Instruct-q4f16_1-MLC",
};

function load(): Settings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem("mneme.settings") || "{}") };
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
