import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      strategies: "injectManifest",
      srcDir: "src",
      filename: "sw.ts",
      registerType: "autoUpdate",
      injectRegister: false,
      injectManifest: {
        globPatterns: ["**/*.{js,css,html,svg,png,woff2,webmanifest}"],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
        // On-device AI runtime is large and only loaded when switched on.
        // Non-Latin font subsets still load from the network if a page ever needs them.
        globIgnores: ["**/web-llm*.js", "**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese,hebrew,math,symbols}-*.woff2"],
      },
      manifest: {
        name: "Mneme — revision planner",
        short_name: "Mneme",
        description: "Spaced-repetition revision planner for MBBS and NEET-PG.",
        theme_color: "#0b0b0d",
        background_color: "#0b0b0d",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        shortcuts: [
          { name: "Add topics", short_name: "Add", url: "/?add=1", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
          { name: "Calendar", url: "/calendar", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
          { name: "Flashcards", url: "/review", icons: [{ src: "/icon-192.png", sizes: "192x192" }] },
        ],
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
          { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  build: {
    chunkSizeWarningLimit: 6000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes("@mlc-ai/web-llm")) return "web-llm";
          if (id.includes("firebase")) return "firebase";
        },
      },
    },
  },
  test: { environment: "node" },
} as any);
