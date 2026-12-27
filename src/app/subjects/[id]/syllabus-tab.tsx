"use client";

import React from "react";
import { CheckCircle2, CloudOff, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MarkdownMathEditor } from "@/components/workspace/markdown-math-editor";
import { MathPreview } from "@/components/workspace/math-preview";
import { errorMessage, useNote } from "@/hooks/use-hierarchy";
import { useNoteAutosave } from "@/hooks/use-note-autosave";

export function SyllabusTab({ subjectId, canEdit }: { subjectId: string; canEdit: boolean }) {
  const { data: note, isLoading, error } = useNote("subject", subjectId, "syllabus");

  if (isLoading) return <Skeleton className="h-80 w-full rounded-xl" />;
  // a failed background refetch keeps the last loaded syllabus, so the open editor and its text stay
  if (!note) return <p className="text-xs text-destructive">{errorMessage(error, "Could not load the syllabus")}</p>;

  if (!canEdit) {
    return (
      <div className="rounded-xl border border-border bg-card p-4">
        {note.bodyMarkdown ? (
          <MathPreview content={note.bodyMarkdown} />
        ) : (
          <p className="text-xs text-muted-foreground">No syllabus written yet.</p>
        )}
      </div>
    );
  }

  return <SyllabusEditor key={subjectId} subjectId={subjectId} initial={note.bodyMarkdown} />;
}

function SyllabusEditor({ subjectId, initial }: { subjectId: string; initial: string }) {
  const { value, setValue, dirty, saving, failed, saveError, saveNow, queued } = useNoteAutosave(
    { scope: "subject", scopeId: subjectId, kind: "syllabus" },
    initial
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Units and topics for this subject. Markdown and LaTeX ($x^2$) are supported.</p>
        <div className="flex items-center gap-2">
          {failed && !saving && <span className="text-xs text-destructive">{errorMessage(saveError, "Save failed")}</span>}
          {dirty && !failed && !saving && <span className="text-xs text-muted-foreground">Unsaved</span>}
          {!dirty && queued && !saving && (
            <span
              className="text-xs text-amber-600 dark:text-amber-400 flex items-center gap-1"
              title="Saved on this device. It will sync to the server automatically."
            >
              <CloudOff className="w-3.5 h-3.5" /> Saved offline
            </span>
          )}
          {!dirty && !queued && value && !saving && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          <Button size="sm" className="gap-1.5" onClick={() => saveNow(value)} disabled={!dirty || saving}>
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save
          </Button>
        </div>
      </div>
      <div className="h-[60vh] min-h-80 rounded-xl border border-border overflow-hidden bg-card">
        <MarkdownMathEditor
          value={value}
          onChange={setValue}
          placeholder={"## Unit 1: Introduction\n- Topic A\n- Topic B"}
          defaultMode="split"
          exportTitle="Syllabus"
        />
      </div>
    </div>
  );
}
