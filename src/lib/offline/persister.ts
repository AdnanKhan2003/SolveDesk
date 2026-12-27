import type { PersistedClient, Persister } from "@tanstack/react-query-persist-client";
import { QUERY_CACHE_KEY } from "./constants";
import { deleteOfflineValue, getOfflineValue, setOfflineValue } from "./queue";

/** Stores the dehydrated React Query cache in the same IndexedDB as the mutation queue. */
export function createOfflinePersister(): Persister {
  return {
    restoreClient: async () => {
      try {
        return await getOfflineValue<PersistedClient>(QUERY_CACHE_KEY);
      } catch {
        return undefined;
      }
    },
    persistClient: async (client) => {
      try {
        await setOfflineValue(QUERY_CACHE_KEY, client);
      } catch {
        // storage full or IndexedDB blocked: the app still works online
      }
    },
    removeClient: async () => {
      try {
        await deleteOfflineValue(QUERY_CACHE_KEY);
      } catch {
        // nothing persisted
      }
    },
  };
}

export async function removePersistedQueryCache(): Promise<void> {
  try {
    await deleteOfflineValue(QUERY_CACHE_KEY);
  } catch {
    // IndexedDB unavailable
  }
}
