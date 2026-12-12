"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  RefreshCw,
  LayoutDashboard,
} from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";

export default function ErrorPage({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("[SolveDesk ErrorBoundary]", error);
  }, [error]);

  const digest =
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
      ? (error as { digest: string }).digest
      : null;

  const message =
    error instanceof Error && error.message
      ? error.message
      : "An unexpected error occurred while rendering this page.";

  const handleRecover = () => {
    if (retry) {
      retry();
    } else if (reset) {
      reset();
    } else {
      window.location.reload();
    }
  };

  return (
    <div className="flex items-center justify-center min-h-[70vh] h-full p-4 sm:p-8 bg-background">
      <div className="flex flex-col items-center justify-center p-6 sm:p-8 text-center rounded-xl border border-dashed border-border/80 bg-card/40 max-w-md w-full select-none">
        <div className="w-12 h-12 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive mb-3.5">
          <AlertTriangle className="w-6 h-6" />
        </div>

        <h1 className="text-base font-semibold text-foreground tracking-tight">
          Something went wrong
        </h1>
        <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed max-w-sm">
          {message}
        </p>

        {digest && (
          <p className="mt-2 text-[11px] font-mono text-muted-foreground/80 bg-muted/50 px-2 py-0.5 rounded border border-border">
            Error ID: {digest}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          <Button
            size="sm"
            onClick={handleRecover}
            className="gap-1.5 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Try Again</span>
          </Button>
          <Link href="/dashboard">
            <Button
              size="sm"
              variant="outline"
              className="gap-1.5 text-xs cursor-pointer"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Dashboard</span>
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
