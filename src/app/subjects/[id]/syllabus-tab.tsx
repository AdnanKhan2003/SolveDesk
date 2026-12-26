"use client";

import React, { useState } from "react";
import { CheckCircle2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MarkdownMathEditor } from "@/components/workspace/markdown-math-editor";
import { MathPreview } from "@/components/workspace/math-preview";
import { errorMessage, useNote, useSaveNote } from "@/hooks/use-hierarchy";

export function SyllabusTab({ subjectId, canEdit }: { subjectId: string; canEdit: boolean }) {
  const { data: note, isLoading, error } = useNote("subject", subjectId, "syllabus");

  if (isLoading) return <Skeleton className="h-80 w-full rounded-xl" />;
  if (error || !note) return <p className="text-xs text-destructive">{errorMessage(error, "Could not load the syllabus")}</p>;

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
  const [value, setValue] = useState(initial);
  const [savedValue, setSavedValue] = useState(initial);
  const save = useSaveNote();
  const dirty = value !== savedValue;

  const handleSave = () =>
    save.mutate(
      { scope: "subject", scopeId: subjectId, kind: "syllabus", bodyMarkdown: value },
      { onSuccess: (doc) => setSavedValue(doc.bodyMarkdown) }
    );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">Units and topics for this subject. Markdown and LaTeX ($x^2$) are supported.</p>
        <div className="flex items-center gap-2">
          {save.isError && <span className="text-xs text-destructive">{errorMessage(save.error, "Save failed")}</span>}
          {!dirty && savedValue && !save.isPending && (
            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> Saved
            </span>
          )}
          <Button size="sm" className="gap-1.5" onClick={handleSave} disabled={!dirty || save.isPending}>
            {save.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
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
