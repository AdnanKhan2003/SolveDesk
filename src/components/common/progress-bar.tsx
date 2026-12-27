import React from "react";
import { cn } from "@/lib/utils";

interface ProgressBarProps {
  value: number;
  total: number;
  showLabel?: boolean;
  size?: "xs" | "sm" | "default";
  className?: string;
}

export function ProgressBar({
  value,
  total,
  showLabel = false,
  size = "sm",
  className,
}: ProgressBarProps) {
  const percentage = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;

  const heightClasses = {
    xs: "h-1.5",
    sm: "h-2",
    default: "h-2.5",
  }[size];

  return (
    <div className={cn("w-full space-y-1 select-none", className)}>
      {showLabel && (
        <div className="flex items-center justify-between text-[11px] font-mono text-muted-foreground">
          <span>{total > 0 ? `${percentage}% complete` : `${value} solved`}</span>
          {total > 0 && (
            <span>
              {value} / {total}
            </span>
          )}
        </div>
      )}
      <div
        className={cn(
          "w-full bg-muted/60 rounded-full overflow-hidden border border-border/40",
          heightClasses
        )}
      >
        <div
          className="h-full bg-emerald-500 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
