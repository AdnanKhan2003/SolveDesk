"use client";

import React from "react";
import { LESSON_STATUS_LABELS, type LessonStatus } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const STATUS_STYLES: Record<LessonStatus, string> = {
  not_started: "border-border text-muted-foreground",
  in_progress: "border-sky-500/40 text-sky-600 dark:text-sky-400 bg-sky-500/10",
  done: "border-emerald-500/40 text-emerald-600 dark:text-emerald-400 bg-emerald-500/10",
  revise: "border-amber-500/40 text-amber-600 dark:text-amber-400 bg-amber-500/10",
};

interface LessonStatusSelectProps {
  value: LessonStatus;
  onChange: (status: LessonStatus) => void;
  disabled?: boolean;
}

export function LessonStatusSelect({ value, onChange, disabled }: LessonStatusSelectProps) {
  return (
    <select
      aria-label="Lesson status"
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value as LessonStatus)}
      className={cn(
        "h-7 rounded-md border px-2 text-[11px] font-semibold bg-background cursor-pointer disabled:cursor-default",
        STATUS_STYLES[value]
      )}
    >
      {(Object.keys(LESSON_STATUS_LABELS) as LessonStatus[]).map((s) => (
        <option key={s} value={s}>
          {LESSON_STATUS_LABELS[s]}
        </option>
      ))}
    </select>
  );
}
