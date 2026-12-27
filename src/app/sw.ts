/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import type { PrecacheEntry, SerwistGlobalConfig } from "serwist";
import { NetworkOnly, Serwist } from "serwist";
import { SW_SYNCED_MESSAGE, SYNC_TAG } from "../lib/offline/constants";
import { flushPendingMutations } from "../lib/offline/flush";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    {
      // Never cache API responses in the worker: notes and progress have their own IndexedDB queue,
      // and auth/session responses must always come from the network.
      matcher: ({ url }) => url.pathname.startsWith("/api/"),
      handler: new NetworkOnly(),
    },
    ...defaultCache,
  ],
  fallbacks: {
    entries: [
      {
        url: "/offline",
        matcher({ request }) {
          return request.destination === "document";
        },
      },
    ],
  },
});

serwist.addEventListeners();

self.addEventListener("sync", (event) => {
  if (event.tag !== SYNC_TAG) return;
  event.waitUntil(
    (async () => {
      const summary = await flushPendingMutations();
      // Another context is syncing or the session expired: keep the queue for the page-driven flow
      // instead of burning background retries. A signed-out user also resolves without retrying.
      if (summary.locked || summary.authRequired) return;

      if (summary.synced > 0 || summary.failed > 0) {
        const windowClients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        for (const client of windowClients) {
          client.postMessage({ type: SW_SYNCED_MESSAGE, summary });
        }
      }

      if (summary.retryable) {
        // Throwing tells the browser the sync failed so it schedules a retry with its own backoff.
        throw new Error(summary.lastError ?? "Offline sync failed; the browser will retry it.");
      }
    })()
  );
});
