"use client";

import { useSyncExternalStore } from "react";
import { getPendingSnapshot, subscribePendingMutations, type PendingMutation } from "@/lib/offline/queue";

export function usePendingMutations(): readonly PendingMutation[] {
  return useSyncExternalStore(subscribePendingMutations, getPendingSnapshot, getPendingSnapshot);
}
