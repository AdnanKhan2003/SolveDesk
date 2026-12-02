"use client";

import React, { useState } from "react";
import { MathPreview } from "./math-preview";
import { cn } from "@/lib/utils";

interface MarkdownMathEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  defaultMode?: "edit" | "split" | "preview";
  helperText?: string;
  className?: string;
  textareaRef?: React.Ref<HTMLTextAreaElement>;
  onKeyDown?: React.KeyboardEventHandler<HTMLTextAreaElement>;
  onFocus?: React.FocusEventHandler<HTMLTextAreaElement>;
  actions?: React.ReactNode;
  previewClassName?: string;
}

export function MarkdownMathEditor({
  value,
  onChange,
  placeholder = "Write solution, notes, or math with $inline$ and $$block$$ LaTeX...",
  defaultMode = "split",
  helperText = "Markdown & LaTeX ($...$ inline, $$...$$ block)",
  className,
  textareaRef,
  onKeyDown,
  onFocus,
  actions,
  previewClassName,
}: MarkdownMathEditorProps) {
  const [mode, setMode] = useState<"edit" | "split" | "preview">(defaultMode);

  return (
    <div className={cn("flex-1 overflow-hidden flex flex-col h-full", className)}>
      <div className="h-8 px-3 border-b border-border bg-card/60 flex items-center justify-between shrink-0 select-none">
        <span className="text-[10px] text-muted-foreground font-mono truncate">
          {helperText}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
        {actions}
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
      </div>

      <div
        className={cn(
          "flex-1 overflow-hidden flex",
          mode === "split" ? "flex-col md:flex-row" : "flex-row"
        )}
      >
        {(mode === "edit" || mode === "split") && (
          <div
            className={cn(
              "flex flex-col border-border bg-background min-h-0",
              mode === "split"
                ? "h-1/2 md:h-full w-full md:w-1/2 border-b md:border-b-0 md:border-r"
                : "h-full w-full"
            )}
          >
            <textarea
              ref={textareaRef}
              onKeyDown={onKeyDown}
              onFocus={onFocus}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              className="flex-1 p-3 sm:p-4 bg-transparent text-foreground font-mono text-xs leading-relaxed outline-none resize-none overflow-auto"
            />
          </div>
        )}

        {(mode === "preview" || mode === "split") && (
          <div
            className={cn(
              "overflow-auto p-3.5 sm:p-5 bg-card/30 min-h-0",
              mode === "split"
                ? "h-1/2 md:h-full w-full md:w-1/2"
                : "h-full w-full"
            )}
          >
            {value ? (
              <MathPreview content={value} className={previewClassName} />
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
