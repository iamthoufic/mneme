// The Android app (Capacitor) runs the same code as the website from https://localhost.
// Anything that must reach the real site (AI relay, MCP links) uses SITE instead of location.origin.
import { Capacitor } from "@capacitor/core";

export const isNative = Capacitor.isNativePlatform();

/** Public address of the site; also what the app calls for /api/*. */
export const SITE_URL = "https://mneme-notes.vercel.app";
export const SITE = isNative ? SITE_URL : typeof location !== "undefined" ? location.origin : SITE_URL;
