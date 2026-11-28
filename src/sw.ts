/// <reference lib="webworker" />
// Service worker: precaches the app so it opens with no connection,
// and shows the daily reminder (periodic sync, Chrome/Android installed app).
import { precacheAndRoute, cleanupOutdatedCaches, createHandlerBoundToURL } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { dueSummary } from "./lib/summary";
import { todayKey } from "./lib/dates";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | { url: string; revision: string | null })[] };

self.skipWaiting();
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
registerRoute(new NavigationRoute(createHandlerBoundToURL("/index.html")));

const META = "mneme-meta";

async function remindInBackground() {
  const today = todayKey();
  const cache = await caches.open(META);
  const last = await (await cache.match("/__last-notified"))?.text();
  if (last === today) return;
  const sum = await dueSummary(today);
  if (sum.overdue + sum.dueToday === 0) return;
  await self.registration.showNotification(`${sum.topics} topics to revise today`, {
    body: sum.overdue ? `${sum.dueToday} due today · ${sum.overdue} overdue` : `${sum.dueToday} revisions due today`,
    icon: "/icon-192.png",
    badge: "/badge-96.png",
    tag: "mneme-daily",
    data: { url: "/" },
  });
  await cache.put("/__last-notified", new Response(today));
}

self.addEventListener("periodicsync", (e: Event) => {
  const ev = e as ExtendableEvent & { tag: string };
  if (ev.tag === "mneme-daily") ev.waitUntil(remindInBackground());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data?.url as string) ?? "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => "focus" in c);
      return open ? (open as WindowClient).focus() : self.clients.openWindow(url);
    }),
  );
});
