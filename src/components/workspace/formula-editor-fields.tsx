"use client";

import React, { useRef } from "react";
import { Input } from "@/components/ui/input";
import { MathPreview } from "./math-preview";

const FORMULA_SNIPPETS = [
  { label: "a/b", latex: "\\frac{a}{b}" },
  { label: "√x", latex: "\\sqrt{x}" },
  { label: "xⁿ", latex: "x^{n}" },
  { label: "xᵢ", latex: "x_{i}" },
  { label: "∑", latex: "\\sum_{i=1}^{n}" },
  { label: "∫", latex: "\\int_{a}^{b}" },
  { label: "lim", latex: "\\lim_{x \\to \\infty}" },
  { label: "λ", latex: "\\lambda" },
  { label: "θ", latex: "\\theta" },
  { label: "Θ", latex: "\\Theta(n)" },
  { label: "⇒", latex: "\\implies" },
  { label: "≤", latex: "\\le" },
  { label: "≥", latex: "\\ge" },
  { label: "≠", latex: "\\neq" },
] as const;

interface FormulaEditorFieldsProps {
  title: string;
  onTitleChange: (val: string) => void;
  latexFormula: string;
  onLatexFormulaChange: (val: string) => void;
  description: string;
  onDescriptionChange: (val: string) => void;
  titlePlaceholder?: string;
  latexPlaceholder?: string;
  descriptionPlaceholder?: string;
}

export function FormulaEditorFields({
  title,
  onTitleChange,
  latexFormula,
  onLatexFormulaChange,
  description,
  onDescriptionChange,
  titlePlaceholder = "e.g. Little's Law, Bayes' Theorem",
  latexPlaceholder = "e.g. L = \\lambda \\cdot W",
  descriptionPlaceholder = "e.g. Valid for any stable queueing system",
}: FormulaEditorFieldsProps) {
  const latexInputRef = useRef<HTMLInputElement>(null);

  const insertSnippet = (snippet: string) => {
    const el = latexInputRef.current;
    const start = el?.selectionStart ?? latexFormula.length;
    const end = el?.selectionEnd ?? latexFormula.length;
    const next =
      latexFormula.slice(0, start) + snippet + latexFormula.slice(end);
    onLatexFormulaChange(next);
    requestAnimationFrame(() => {
      if (!latexInputRef.current) return;
      latexInputRef.current.focus();
      const pos = start + snippet.length;
      latexInputRef.current.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="space-y-3.5">
      <div>
        <label className="text-xs font-medium block mb-1">Formula Title</label>
        <Input
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          placeholder={titlePlaceholder}
          required
          className="text-xs"
        />
      </div>

      <div className="space-y-1.5">
        <label className="text-xs font-medium block">LaTeX Expression</label>
        <div className="flex flex-wrap gap-1">
          {FORMULA_SNIPPETS.map((item) => (
            <button
              key={item.label}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => insertSnippet(item.latex)}
              title={item.latex}
              className="px-1.5 py-0.5 rounded border border-border bg-muted/40 hover:bg-muted text-[11px] font-mono text-foreground cursor-pointer transition-colors"
            >
              {item.label}
            </button>
          ))}
        </div>
        <Input
          ref={latexInputRef}
          value={latexFormula}
          onChange={(e) => onLatexFormulaChange(e.target.value)}
          placeholder={latexPlaceholder}
          required
          className="text-xs font-mono"
        />
      </div>

      {/* Live KaTeX Preview */}
      <div className="space-y-1">
        <span className="text-[11px] font-medium text-muted-foreground block">
          Live KaTeX Preview
        </span>
        <div className="min-h-12 p-3 rounded-lg border border-border/70 bg-muted/25 flex items-center justify-center overflow-x-auto">
          {latexFormula.trim() ? (
            <MathPreview content={`$$${latexFormula}$$`} />
          ) : (
            <span className="text-[11px] text-muted-foreground italic">
              Rendered equation appears here as you type...
            </span>
          )}
        </div>
      </div>

      <div>
        <label className="text-xs font-medium block mb-1">
          Notes / Usage Hint (Optional)
        </label>
        <Input
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder={descriptionPlaceholder}
          className="text-xs"
        />
      </div>
    </div>
  );
}
