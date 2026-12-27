import { USER_CACHE_NAMES } from "./constants";
import { removePersistedQueryCache } from "./persister";

/**
 * Clears authenticated page/query caches on sign out without deleting queued mutations,
 * so the next sign-in on this device can still sync them.
 */
export async function clearUserOfflineCaches(): Promise<void> {
  await removePersistedQueryCache();
  if (typeof caches === "undefined") return;
  await Promise.all(
    USER_CACHE_NAMES.map((name) => caches.delete(name).catch(() => false))
  );
}
