"use client";

import React, { useRef, useState } from "react";
import {
  Bold,
  Italic,
  Heading2,
  List,
  ListTodo,
  Code2,
  Sigma,
  SquareSigma,
} from "lucide-react";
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

type FormatAction = {
  id: string;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  apply: (
    text: string,
    start: number,
    end: number
  ) => { nextValue: string; nextStart: number; nextEnd: number };
};

function wrapSelection(
  text: string,
  start: number,
  end: number,
  before: string,
  after: string,
  fallback: string
) {
  const selected = text.slice(start, end);
  const content = selected || fallback;
  const nextValue =
    text.slice(0, start) + before + content + after + text.slice(end);
  const nextStart = start + before.length;
  const nextEnd = nextStart + content.length;
  return { nextValue, nextStart, nextEnd };
}

function insertLinePrefix(
  text: string,
  start: number,
  end: number,
  prefix: string,
  fallback: string
) {
  const selected = text.slice(start, end);
  if (selected) {
    const prefixed = selected
      .split("\n")
      .map((line) => (line.startsWith(prefix) ? line : `${prefix}${line}`))
      .join("\n");
    const nextValue = text.slice(0, start) + prefixed + text.slice(end);
    return {
      nextValue,
      nextStart: start,
      nextEnd: start + prefixed.length,
    };
  }
  const needsNewline = start > 0 && text[start - 1] !== "\n";
  const insertion = `${needsNewline ? "\n" : ""}${prefix}${fallback}`;
  const nextValue = text.slice(0, start) + insertion + text.slice(end);
  const nextStart =
    start + (needsNewline ? 1 : 0) + prefix.length;
  return {
    nextValue,
    nextStart,
    nextEnd: nextStart + fallback.length,
  };
}

const FORMAT_ACTIONS: FormatAction[] = [
  {
    id: "heading",
    label: "H2",
    title: "Heading (## )",
    icon: Heading2,
    apply: (text, start, end) =>
      insertLinePrefix(text, start, end, "## ", "Section Heading"),
  },
  {
    id: "bold",
    label: "Bold",
    title: "Bold (**text**)",
    icon: Bold,
    apply: (text, start, end) =>
      wrapSelection(text, start, end, "**", "**", "bold text"),
  },
  {
    id: "italic",
    label: "Italic",
    title: "Italic (*text*)",
    icon: Italic,
    apply: (text, start, end) =>
      wrapSelection(text, start, end, "*", "*", "italic text"),
  },
  {
    id: "list",
    label: "List",
    title: "Bullet list (- item)",
    icon: List,
    apply: (text, start, end) =>
      insertLinePrefix(text, start, end, "- ", "List item"),
  },
  {
    id: "checklist",
    label: "Checklist",
    title: "Checklist (- [ ] task)",
    icon: ListTodo,
    apply: (text, start, end) =>
      insertLinePrefix(text, start, end, "- [ ] ", "Revision item"),
  },
  {
    id: "code",
    label: "Code",
    title: "Inline or block code",
    icon: Code2,
    apply: (text, start, end) => {
      const selected = text.slice(start, end);
      if (selected.includes("\n")) {
        return wrapSelection(text, start, end, "```\n", "\n```", "code");
      }
      return wrapSelection(text, start, end, "`", "`", "code");
    },
  },
  {
    id: "inline-math",
    label: "$x$",
    title: "Inline LaTeX ($...$)",
    icon: Sigma,
    apply: (text, start, end) =>
      wrapSelection(text, start, end, "$", "$", "x^2 + y^2"),
  },
  {
    id: "block-math",
    label: "$$",
    title: "Block LaTeX ($$...$$)",
    icon: SquareSigma,
    apply: (text, start, end) => {
      const needsLead = start > 0 && text[start - 1] !== "\n";
      const before = `${needsLead ? "\n" : ""}$$\n`;
      const after = "\n$$\n";
      return wrapSelection(text, start, end, before, after, "\\frac{a}{b}");
    },
  },
];

export function MarkdownMathEditor({
  value,
  onChange,
  placeholder = "Write solution, notes, or math with $inline$ and $$block$$ LaTeX...",
  defaultMode = "split",
  helperText = "Markdown & LaTeX ($...$ inline, $$...$$ block)",
  className,
}: MarkdownMathEditorProps) {
  const [mode, setMode] = useState<"edit" | "split" | "preview">(defaultMode);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleFormat = (action: FormatAction) => {
    const el = textareaRef.current;
    const start = el ? el.selectionStart : value.length;
    const end = el ? el.selectionEnd : value.length;
    const { nextValue, nextStart, nextEnd } = action.apply(value, start, end);
    onChange(nextValue);

    requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(nextStart, nextEnd);
    });
  };

  return (
    <div className={cn("flex-1 overflow-hidden flex flex-col h-full", className)}>
      {/* Editor Controls Bar */}
      <div className="h-8 px-3 border-b border-border bg-card/60 flex items-center justify-between gap-2 shrink-0 select-none">
        <span className="text-[10px] text-muted-foreground font-mono truncate">
          {helperText}
        </span>

        <div className="flex items-center bg-muted/40 p-0.5 rounded border border-border shrink-0">
          <button
            type="button"
            onClick={() => setMode("edit")}
            className={cn(
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer",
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
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer",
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
              "px-2 py-0.5 rounded text-[10px] font-medium transition-colors cursor-pointer",
              mode === "preview"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            Preview
          </button>
        </div>
      </div>

      {/* Quick Markdown + KaTeX Formatting Toolbar */}
      {mode !== "preview" && (
        <div className="h-8 px-2.5 border-b border-border/70 bg-muted/20 flex items-center gap-1 overflow-x-auto scrollbar-none shrink-0 select-none">
          {FORMAT_ACTIONS.map((action, idx) => {
            const Icon = action.icon;
            const isMath = action.id === "inline-math" || action.id === "block-math";
            return (
              <React.Fragment key={action.id}>
                {idx === 6 && (
                  <span className="h-4 w-px bg-border mx-1 shrink-0" />
                )}
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleFormat(action)}
                  title={action.title}
                  className={cn(
                    "inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-medium transition-colors cursor-pointer shrink-0",
                    isMath
                      ? "text-purple-600 dark:text-purple-400 hover:bg-purple-500/10"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
                  )}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline font-mono text-[10px]">
                    {action.label}
                  </span>
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {/* Editor Panes */}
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
