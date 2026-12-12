"use client";

import React, { useEffect } from "react";
import "./globals.css";

export default function GlobalError({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  useEffect(() => {
    console.error("[SolveDesk GlobalError]", error);
  }, [error]);

  const digest =
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string"
      ? (error as { digest: string }).digest
      : null;

  const handleRecover = () => {
    if (retry) {
      retry();
    } else if (reset) {
      reset();
    } else {
      window.location.href = "/dashboard";
    }
  };

  return (
    <html lang="en">
      <head>
        <title>Error | SolveDesk</title>
      </head>
      <body className="antialiased min-h-screen flex items-center justify-center p-4 bg-background text-foreground font-sans">
        <div className="flex flex-col items-center justify-center p-6 sm:p-8 text-center rounded-xl border border-dashed border-border bg-card max-w-md w-full">
          <div className="w-12 h-12 rounded-2xl bg-destructive/10 border border-destructive/20 flex items-center justify-center text-destructive mb-3.5 text-lg font-bold">
            !
          </div>
          <h1 className="text-base font-semibold tracking-tight">
            Application Error
          </h1>
          <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">
            A critical error occurred while loading SolveDesk. Try recovering
            or return to the dashboard.
          </p>
          {digest && (
            <p className="mt-2 text-[11px] font-mono text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border">
              Error ID: {digest}
            </p>
          )}
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={handleRecover}
              className="inline-flex items-center justify-center rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground hover:opacity-90 transition-opacity cursor-pointer"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = "/dashboard";
              }}
              className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-3.5 py-2 text-xs font-medium hover:bg-muted transition-colors cursor-pointer"
            >
              Go to Dashboard
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
