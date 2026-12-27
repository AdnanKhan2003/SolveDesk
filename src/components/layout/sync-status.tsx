"use client";

import React from "react";
import { AlertTriangle, CheckCircle2, CloudOff, CloudUpload, Loader2 } from "lucide-react";
import { useOfflineStatus } from "@/providers/offline-provider";
import { clearCachedUser } from "@/hooks/use-app-user";
import { signOut } from "@/lib/auth-client";
import { clearUserOfflineCaches } from "@/lib/offline/cache-cleanup";
import { cn } from "@/lib/utils";

export function SyncStatus({ compact = false }: { compact?: boolean }) {
  const { online, syncing, pendingCount, failedCount, authRequired, lastError, syncNow, retryFailed } =
    useOfflineStatus();

  let icon: React.ReactNode;
  let label: string;
  let tone = "text-muted-foreground";
  let action: (() => void) | null = null;

  if (!online) {
    icon = <CloudOff className="w-3.5 h-3.5" />;
    label = pendingCount > 0 ? `Offline · ${pendingCount} to sync` : "Offline";
    tone = "text-amber-600 dark:text-amber-400";
  } else if (syncing) {
    icon = <Loader2 className="w-3.5 h-3.5 animate-spin" />;
    label = "Syncing...";
    tone = "text-sky-600 dark:text-sky-400";
  } else if (authRequired && pendingCount > 0) {
    icon = <AlertTriangle className="w-3.5 h-3.5" />;
    label = "Sign in again to sync";
    tone = "text-amber-600 dark:text-amber-400";
    action = () => {
      // Clearing the expired cookie lets /login render; queued edits stay in IndexedDB for this user.
      void signOut()
        .catch(() => undefined)
        .then(async () => {
          await clearUserOfflineCaches();
          clearCachedUser();
          window.location.replace("/login");
        });
    };
  } else if (failedCount > 0) {
    icon = <AlertTriangle className="w-3.5 h-3.5" />;
    label = failedCount === 1 ? "1 change failed to sync" : `${failedCount} changes failed to sync`;
    tone = "text-destructive";
    action = () => {
      void retryFailed();
    };
  } else if (pendingCount > 0) {
    icon = <CloudUpload className="w-3.5 h-3.5" />;
    label = pendingCount === 1 ? "1 change waiting to sync" : `${pendingCount} changes waiting to sync`;
    tone = "text-sky-600 dark:text-sky-400";
    action = () => {
      void syncNow();
    };
  } else {
    icon = <CheckCircle2 className="w-3.5 h-3.5" />;
    label = "Synced";
    tone = "text-emerald-600 dark:text-emerald-400";
  }

  const title = lastError || label;

  if (compact) {
    if (action) {
      return (
        <button
          type="button"
          onClick={action}
          title={title}
          className={cn("p-1.5 rounded-md hover:bg-muted transition-colors cursor-pointer", tone)}
        >
          {icon}
        </button>
      );
    }
    return (
      <span title={title} className={cn("p-1.5 flex items-center justify-center", tone)}>
        {icon}
      </span>
    );
  }

  const content = (
    <>
      {icon}
      <span className="truncate">{label}</span>
    </>
  );

  return action ? (
    <button
      type="button"
      onClick={action}
      title={lastError || "Click to sync now"}
      className={cn(
        "w-full flex items-center gap-1.5 text-[10px] font-medium px-1 py-1 rounded-md hover:bg-muted transition-colors cursor-pointer",
        tone
      )}
    >
      {content}
    </button>
  ) : (
    <div title={title} className={cn("w-full flex items-center gap-1.5 text-[10px] font-medium px-1 py-1", tone)}>
      {content}
    </div>
  );
}
