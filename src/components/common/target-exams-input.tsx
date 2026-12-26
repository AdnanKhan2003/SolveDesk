"use client";

import React, { useState } from "react";
import { Plus, Sparkles, Target, X } from "@/components/icons/animated-icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export const POPULAR_EXAMS = [
  "GATE CSE 2026",
  "MCA",
  "B.Sc Microbiology",
  "B.Tech CSE",
  "JEE Advanced",
  "NEET UG",
  "UPSC CSAT",
  "CAT 2025",
  "GRE / GMAT",
];

export function parseTargetExams(value?: string | null): string[] {
  if (!value) return [];
  const seen = new Set<string>();
  const list: string[] = [];
  for (const part of value.split(",")) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push(trimmed);
    }
  }
  return list;
}

export function serializeTargetExams(exams: string[]): string {
  return exams.join(", ");
}

interface TargetExamsInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  compact?: boolean;
}

/**
 * Multi-select / free-text tag input for one or more Target Exams or Courses.
 * Stores values as a comma-separated string for seamless compatibility.
 */
export function TargetExamsInput({
  value,
  onChange,
  placeholder = "Add exam or course (e.g. GATE CSE, MCA) & press Enter",
  compact = false,
}: TargetExamsInputProps) {
  const [draft, setDraft] = useState("");
  const exams = parseTargetExams(value);

  const addExam = (raw: string) => {
    const trimmed = raw.trim().replace(/,/g, "");
    if (!trimmed) return;
    const exists = exams.some(
      (e) => e.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setDraft("");
      return;
    }
    onChange(serializeTargetExams([...exams, trimmed]));
    setDraft("");
  };

  const removeExam = (target: string) => {
    onChange(
      serializeTargetExams(
        exams.filter((e) => e.toLowerCase() !== target.toLowerCase())
      )
    );
  };

  const togglePreset = (preset: string) => {
    const exists = exams.some(
      (e) => e.toLowerCase() === preset.toLowerCase()
    );
    if (exists) {
      removeExam(preset);
    } else {
      addExam(preset);
    }
  };

  return (
    <div className="space-y-2.5">
      {/* Selected Target Exams Chips */}
      {exams.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {exams.map((exam) => (
            <Badge
              key={exam}
              variant="secondary"
              className="pl-2 pr-1 py-0.5 text-[11px] font-medium gap-1 border border-border bg-primary/10 text-foreground"
            >
              <Target className="w-3 h-3 text-primary shrink-0" />
              <span>{exam}</span>
              <button
                type="button"
                onClick={() => removeExam(exam)}
                className="ml-0.5 p-0.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground cursor-pointer"
                aria-label={`Remove ${exam}`}
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}

      {/* Add Input + Button */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Target className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === ",") {
                e.preventDefault();
                addExam(draft);
              }
            }}
            placeholder={placeholder}
            className={cn(
              "pl-9 text-xs",
              compact ? "h-10 rounded-lg bg-card/60" : "h-9"
            )}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => addExam(draft)}
          disabled={!draft.trim()}
          className={cn(
            "text-xs gap-1 shrink-0 cursor-pointer",
            compact ? "h-10 rounded-lg px-3" : "h-9 px-3"
          )}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add</span>
        </Button>
      </div>

      {/* Preset Toggle Chips */}
      <div className="space-y-1">
        {!compact && (
          <div className="text-[10px] font-semibold text-muted-foreground flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>Click to add or remove exams:</span>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          {(compact ? POPULAR_EXAMS.slice(0, 6) : POPULAR_EXAMS).map((exam) => {
            const isSelected = exams.some(
              (e) => e.toLowerCase() === exam.toLowerCase()
            );
            return (
              <button
                key={exam}
                type="button"
                onClick={() => togglePreset(exam)}
                className={cn(
                  "text-[11px] px-2 py-0.5 rounded-md border transition-all cursor-pointer",
                  isSelected
                    ? "bg-primary text-primary-foreground border-primary font-medium shadow-xs"
                    : "bg-muted/50 hover:bg-muted text-muted-foreground hover:text-foreground border-border/70"
                )}
              >
                {isSelected ? `✓ ${exam}` : `+ ${exam}`}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
