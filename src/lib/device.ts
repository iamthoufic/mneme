// Device + platform detection, used for the "match device" theme icon and keyboard labels.
export type DeviceKind = "phone" | "tablet" | "laptop" | "desktop";

export function detectDevice(): DeviceKind {
  if (typeof navigator === "undefined") return "laptop";
  const ua = navigator.userAgent;
  const uaData = (navigator as Navigator & { userAgentData?: { mobile?: boolean } }).userAgentData;
  const touch = navigator.maxTouchPoints > 1;
  const shortSide = Math.min(screen.width, screen.height);
  // iPadOS reports itself as a Mac, so check touch on "Macintosh" too.
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch);
  if (ipad || /Tablet|PlayBook|Silk/i.test(ua) || (/Android/.test(ua) && !/Mobile/.test(ua))) return "tablet";
  if (uaData?.mobile || /iPhone|iPod|Android.*Mobile|Mobile Safari|Windows Phone/i.test(ua)) return "phone";
  if (touch && shortSide < 600) return "phone";
  if (touch && shortSide < 1100) return "tablet";
  // Big screens without a battery-sized display are usually desktops; we can't know for sure, so default to laptop.
  return shortSide >= 1200 && screen.width >= 2200 ? "desktop" : "laptop";
}

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** The modifier key the user actually has. */
export const modKey = () => (isMac() ? "⌘" : "Ctrl");

/** Alt on Windows/Linux, Option on Mac. */
export const altKey = () => (isMac() ? "⌥" : "Alt");
