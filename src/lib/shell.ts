// Android app glue: back button, system bar colours, import links and reminder scheduling.
// The website never loads this file (main.tsx imports it only inside the app).
import { App } from "@capacitor/app";
import { registerPlugin } from "@capacitor/core";
import { liveQuery } from "dexie";
import { db } from "./db";
import { settings } from "./store";
import { scheduleNativeReminders } from "./tasks";
import { SITE_URL } from "./native";

/** Tiny plugin in MainActivity.java: paints the status and navigation bars to match the page. */
const SystemBars = registerPlugin<{ setColors(o: { color: string; light: boolean }): Promise<void> }>("SystemBars");

function paintBars() {
  const bg = getComputedStyle(document.body).backgroundColor || "rgb(15,15,14)";
  const [r, g, b] = (bg.match(/\d+(\.\d+)?/g) ?? ["15", "15", "14"]).map(Number);
  const hex = `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
  // light page -> dark icons
  const light = 0.299 * r + 0.587 * g + 0.114 * b > 150;
  SystemBars.setColors({ color: hex, light }).catch(() => {});
}

/** Route the app should show for an incoming https://mneme-notes.vercel.app/... link. */
function routeFor(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.origin !== SITE_URL) return null;
    return u.pathname + u.search + u.hash;
  } catch {
    return null;
  }
}

export function startShell(navigate: (to: string) => void) {
  // Android back: close an open dialog first, then go back, and leave the app from the home page.
  App.addListener("backButton", ({ canGoBack }) => {
    if (document.querySelector(".scrim")) {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
      return;
    }
    if (canGoBack && location.pathname !== "/") history.back();
    else App.minimizeApp().catch(() => App.exitApp());
  });

  // Links from ChatGPT/Claude (…/import#d=…) open straight in the app.
  App.addListener("appUrlOpen", ({ url }) => {
    const to = routeFor(url);
    if (to) navigate(to);
  });
  App.getLaunchUrl()
    .then((l) => {
      const to = l?.url && routeFor(l.url);
      if (to) navigate(to);
    })
    .catch(() => {});

  // Bars follow the theme.
  paintBars();
  new MutationObserver(paintBars).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => setTimeout(paintBars, 50));

  // Reminders: reschedule when the app opens, comes back, or what's due changes.
  let t: ReturnType<typeof setTimeout> | undefined;
  const soon = () => {
    clearTimeout(t);
    t = setTimeout(() => scheduleNativeReminders().catch(() => {}), 1500);
  };
  soon();
  App.addListener("resume", soon);
  let lastKey = "";
  settings.subscribe(() => {
    const s = settings.get();
    const key = `${s.remindersOn}|${s.reminderTime}`;
    if (key !== lastKey) (lastKey = key), soon();
  });
  // Any add, tick or delete changes some topic's updatedAt; the newest one is enough to notice.
  liveQuery(async () => (await db.topics.toArray()).reduce((a, x) => Math.max(a, x.updatedAt), 0)).subscribe(soon);

  import("@capacitor/splash-screen").then(({ SplashScreen }) => SplashScreen.hide()).catch(() => {});
}
