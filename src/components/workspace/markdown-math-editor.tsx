"use client";

import React, { useState } from "react";
import { MathPreview } from "./math-preview";
import { cn } from "cn";

interface MarkdownMathEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  defaultMode?: "edit" | "split" | "preview";
  helperText?: string;
  className?: string;
}

export function MarkdownMathEditor({
  value,
  onChange,
  placeholder = "Write solution, notes, or math with $inline$ and $$block$$ LaTeX...",
  defaultMode = "split",
  helperText = "Markdown & LaTeX ($...$ inline, $$...$$ block)",
  className,
}: MarkdownMathEditorProps) {
  const [mode, setMode] = useState<"edit" | "split" | "preview">(defaultMode);

  return (
    <div className={cn("flex-1 overflow-hidden flex flex-col h-full", className)}>
      {/* Editor Controls Bar */}
      <div className="h-8 px-3 border-b border-border bg-card/60 flex items-center justify-between shrink-0 select-none">
        <span className="text-[10px] text-muted-foreground font-mono truncate">
          {helperText}
        </span>

        <div className="flex items-center bg-muted/40 p-0.5 rounded border border-border shrink-0">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors",
              mode === "edit"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Raw
          </button>
          <button
            type="button"
            onClick={() => setMode("split")}
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors",
              mode === "split"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Split
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors",
              mode === "preview"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Preview
          </button>
        </div>
      </div>

      {/* Editor Panes */}
      <div className="flex-1 overflow-hidden flex flex-row">
        {(mode === "edit" || mode === "split") && (
          <div
            className={cn(
              "h-full flex flex-col border-r border-border bg-background",
              mode === "split" ? "w-1/2" : "w-full"
            )}
          >
            <textarea
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="flex-1 p-4 bg-transparent text-foreground font-mono text-xs leading-relaxed outline-none resize-none overflow-auto"
            />
          </div>
        )}

        {(mode === "preview" || mode === "split") && (
          <div
            className={cn(
              "h-full overflow-auto p-5 bg-card/30",
              mode === "split" ? "w-1/2" : "w-full"
            )}
          >
            {value ? (
              <MathPreview content={value} />
            ) : (
              <p className="text-muted-foreground text-xs italic">
                Type markdown or math on the left to see live LaTeX preview.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
