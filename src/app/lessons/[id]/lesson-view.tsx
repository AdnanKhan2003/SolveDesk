"use client";

import React from "react";
import { PageShell } from "@/components/hierarchy/page-shell";
import { LessonStatusSelect } from "@/components/hierarchy/lesson-status-select";
import { useCanEdit, useLesson, useUpdateNode } from "@/hooks/use-hierarchy";

export function LessonView({ id }: { id: string }) {
  const { data: lesson, error } = useLesson(id);
  const canEdit = useCanEdit(lesson?.userId);
  const update = useUpdateNode("lesson");

  return (
    <PageShell
      level="lesson"
      id={id}
      title={lesson?.title ?? (error ? "Lesson not found" : "Loading...")}
      actions={
        lesson && (
          <LessonStatusSelect
            value={lesson.status}
            disabled={!canEdit}
            onChange={(status) => update.mutate({ id, input: { status } })}
          />
        )
      }
    >
      <div className="rounded-xl border border-dashed border-border bg-card/40 p-8 text-center text-xs text-muted-foreground">
        The lesson workspace (PDF on the left, notes and formulas on the right) is being built.
      </div>
    </PageShell>
  );
}
