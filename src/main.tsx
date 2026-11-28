import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/inter";
import "@fontsource-variable/bricolage-grotesque";
import "./styles/global.css";
import App from "./App";
import { ensureDefaultSubjects } from "./lib/repo";
import { initAccount } from "./lib/sync";
import { maybeRemind } from "./lib/tasks";

// Ask the browser not to evict our IndexedDB under storage pressure.
navigator.storage?.persist?.().catch(() => {});

ensureDefaultSubjects().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});

initAccount();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  import("virtual:pwa-register").then(({ registerSW }) => registerSW({ immediate: true }));
}

// Foreground reminder: checked on open, on focus, and every few minutes while open.
const remind = () => maybeRemind().catch(() => {});
setTimeout(remind, 3000);
setInterval(remind, 5 * 60 * 1000);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && remind());
