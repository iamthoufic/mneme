import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/arimo";
import "./styles/global.css";
import App from "./App";
import { ensureDefaultSubjects } from "./lib/repo";
import { initAccount } from "./lib/sync";
import { maybeRemind, WIPED } from "./lib/tasks";
import { startConnectorSync } from "./lib/mcp";
import { startAppearance } from "./lib/appearance";
import { isNative } from "./lib/native";

startAppearance();

// Ask the browser not to evict our IndexedDB under storage pressure.
navigator.storage?.persist?.().catch(() => {});

ensureDefaultSubjects().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

// This device was cleared in another tab: reload so old notes and keys don't linger here.
window.addEventListener("storage", (e) => e.key === WIPED && e.newValue && location.replace("/"));

initAccount();
startConnectorSync();

// The Android app ships its files inside the APK, so it needs no service worker (and must not
// cache an old copy of itself); it gets reminders from native scheduled notifications instead.
if ("serviceWorker" in navigator && import.meta.env.PROD && !isNative) {
  import("virtual:pwa-register").then(({ registerSW }) =>
    registerSW({
      immediate: true,
      // A tab left open for days would otherwise keep showing the old build.
      onRegisteredSW(_url, reg) {
        if (!reg) return;
        const check = () => reg.update().catch(() => {});
        setInterval(check, 30 * 60 * 1000);
        document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && check());
      },
    }),
  );
  // When a new service worker takes over, load the new version once.
  let reloaded = false;
  const hadController = !!navigator.serviceWorker.controller; // first visit: nothing to refresh
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reloaded || !hadController) return;
    reloaded = true;
    location.reload();
  });
}

// Foreground reminder: checked on open, on focus, and every few minutes while open.
const remind = () => maybeRemind().catch(() => {});
setTimeout(remind, 3000);
setInterval(remind, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && remind());
