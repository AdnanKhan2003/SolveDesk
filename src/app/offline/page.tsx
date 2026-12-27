import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { OfflineActions } from "./offline-actions";

export const metadata: Metadata = {
  title: "Offline",
};

export default function OfflinePage() {
  return (
    <div className="flex h-full min-h-[60vh] items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 text-center space-y-4">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-500">
          <WifiOff className="h-5 w-5" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-sm font-bold text-foreground">You&apos;re offline</h1>
          <p className="text-xs leading-relaxed text-muted-foreground">
            This page hasn&apos;t been saved for offline use yet. Pages you&apos;ve already opened stay available, and
            notes and lesson progress you change offline will sync automatically once you&apos;re back online.
          </p>
        </div>
        <OfflineActions />
      </div>
    </div>
  );
}
