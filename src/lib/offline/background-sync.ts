import { SYNC_TAG } from "./constants";

type SyncRegistration = ServiceWorkerRegistration & {
  sync?: { register(tag: string): Promise<void> };
};

/**
 * Asks the browser to wake the service worker when connectivity returns.
 * Browsers without Background Sync (Safari/Firefox) rely on the page-driven drain instead.
 */
export async function registerBackgroundSync(): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const registration = (await navigator.serviceWorker.getRegistration()) as SyncRegistration | undefined;
    if (!registration?.sync) return;
    await registration.sync.register(SYNC_TAG);
  } catch {
    // permission/unsupported: page listeners will drain the queue instead
  }
}
