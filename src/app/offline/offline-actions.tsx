"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useOnlineStatus } from "@/hooks/use-online-status";

export function OfflineActions() {
  const online = useOnlineStatus();

  return (
    <div className="flex flex-col items-center gap-2">
      <Button size="sm" className="gap-1.5" onClick={() => window.location.reload()}>
        <RefreshCw className="h-3.5 w-3.5" />
        {online ? "Reload" : "Try again"}
      </Button>
      {online && (
        <p className="text-[11px] text-emerald-600 dark:text-emerald-400">
          You&apos;re back online.
        </p>
      )}
    </div>
  );
}
