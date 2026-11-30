// App icon, typeface and text size: per-device choices applied to the page.
import { settings } from "./store";

export const APP_ICONS = [
  { id: "ember", name: "Ember" },
  { id: "sunrise", name: "Sunrise" },
  { id: "kiln", name: "Kiln" },
  { id: "dune", name: "Dune" },
  { id: "classic", name: "Classic" },
] as const;
export type AppIconId = (typeof APP_ICONS)[number]["id"];

/** Image for an icon at a display size (CSS px). */
export function iconSrc(id: AppIconId, size: number) {
  if (id === "classic") return size <= 40 ? "/favicon.svg" : "/icon.svg";
  const px = size * 2 <= 64 ? 64 : size * 2 <= 96 ? 96 : 192;
  return `/icons/${id}-${px}.png`;
}

// Four type styles found in most note and study apps. The first is built in; the rest load on demand.
export const FONTS = [
  { id: "sans", name: "Sans", sample: "Helvetica", stack: `"Helvetica Neue", Helvetica, "Arimo Variable", Arimo, Arial, sans-serif` },
  { id: "serif", name: "Serif", sample: "Source Serif", stack: `"Source Serif 4 Variable", Charter, Georgia, serif`, load: () => import("@fontsource-variable/source-serif-4") },
  { id: "rounded", name: "Rounded", sample: "Nunito", stack: `"Nunito Variable", ui-rounded, "SF Pro Rounded", sans-serif`, load: () => import("@fontsource-variable/nunito") },
  { id: "mono", name: "Mono", sample: "JetBrains Mono", stack: `"JetBrains Mono Variable", ui-monospace, Consolas, monospace`, load: () => import("@fontsource-variable/jetbrains-mono") },
] as const;
export type FontId = (typeof FONTS)[number]["id"];

/** Text size steps for the aA slider, as a page zoom. */
export const TEXT_SIZES = [0.9, 0.95, 1, 1.08, 1.16, 1.25] as const;

export function applyAppearance() {
  const s = settings.get();
  const root = document.documentElement;

  const font = FONTS.find((f) => f.id === s.font) ?? FONTS[0];
  if ("load" in font) font.load().catch(() => {});
  root.style.setProperty("--font-ui", font.stack);
  root.style.setProperty("--font-display", font.stack);
  root.dataset.font = font.id;

  const scale = TEXT_SIZES[s.textSize] ?? 1;
  root.style.setProperty("--text-scale", String(scale));
  (document.getElementById("root") as HTMLElement | null)?.style.setProperty("zoom", scale === 1 ? "" : String(scale));

  const icon = s.appIcon;
  const set = (sel: string, href: string, type?: string) => {
    const el = document.querySelector<HTMLLinkElement>(sel);
    if (el && el.getAttribute("href") !== href) {
      el.href = href;
      if (type) el.type = type;
    }
  };
  set('link[rel="icon"]', iconSrc(icon, 32), icon === "classic" ? "image/svg+xml" : "image/png");
  set('link[rel="apple-touch-icon"]', `/icons/${icon}-180.png`);
}

export function startAppearance() {
  applyAppearance();
  let last = "";
  settings.subscribe(() => {
    const s = settings.get();
    const key = `${s.font}|${s.textSize}|${s.appIcon}`;
    if (key !== last) {
      last = key;
      applyAppearance();
    }
  });
}
