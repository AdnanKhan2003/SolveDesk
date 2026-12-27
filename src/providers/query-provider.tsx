"use client";

import React, { useState } from "react";
import { MutationCache, QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { toast } from "sonner";
import { OfflineProvider } from "@/providers/offline-provider";
import { QUERY_CACHE_BUSTER, QUERY_CACHE_MAX_AGE_MS } from "@/lib/offline/constants";
import { createOfflinePersister } from "@/lib/offline/persister";
import { ensurePendingMutationsLoaded } from "@/lib/offline/queue";

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        // errors stay inline in each form; mutations opt into a success toast via meta.success
        mutationCache: new MutationCache({
          onSuccess: (_data, _vars, _ctx, mutation) => {
            const message = mutation.meta?.success;
            if (typeof message === "string") toast.success(message);
          },
        }),
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );
  const [persister] = useState(createOfflinePersister);

  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: QUERY_CACHE_MAX_AGE_MS,
        buster: QUERY_CACHE_BUSTER,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) => query.state.status === "success" && query.state.data !== undefined,
        },
      }}
      // Overlays read the pending queue synchronously, so it must be loaded before the cache is shown.
      onSuccess={() => ensurePendingMutationsLoaded()}
      onError={() => ensurePendingMutationsLoaded()}
    >
      <OfflineProvider>{children}</OfflineProvider>
    </PersistQueryClientProvider>
  );
}
