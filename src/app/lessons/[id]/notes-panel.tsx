"use client";

import React, { useCallback, useImperativeHandle, useRef } from "react";
import { AlertCircle, CheckCircle2, CloudOff, ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MarkdownMathEditor } from "@/components/workspace/markdown-math-editor";
import { MathPreview } from "@/components/workspace/math-preview";
import { errorMessage, useNote, useUploadAsset } from "@/hooks/use-hierarchy";
import { useNoteAutosave } from "@/hooks/use-note-autosave";

export interface NotesApi {
  insert: (markdown: string) => void;
}

interface NotesPanelProps {
  lessonId: string;
  title?: string;
  canEdit: boolean;
  apiRef?: React.Ref<NotesApi>;
}

export function NotesPanel({ lessonId, title, canEdit, apiRef }: NotesPanelProps) {
  const { data: note, isLoading, error } = useNote("lesson", lessonId, "notes");

  if (isLoading) return <Skeleton className="h-full w-full rounded-none" />;
  // a failed background refetch keeps the last loaded note, so the open editor and its text stay
  if (!note) return <p className="p-4 text-xs text-destructive">{errorMessage(error, "Could not load notes")}</p>;

  if (!canEdit) {
    return (
      <div className="h-full overflow-auto p-4">
        {note.bodyMarkdown ? (
          <MathPreview content={note.bodyMarkdown} />
        ) : (
          <p className="text-xs text-muted-foreground">No notes for this lesson yet.</p>
        )}
      </div>
    );
  }

  return <NotesEditor key={lessonId} lessonId={lessonId} initial={note.bodyMarkdown} apiRef={apiRef} exportTitle={title} />;
}

const MAX_IMAGE_WIDTH = 2000;

// blank lines on both sides, or markdown makes the image part of the neighbouring paragraph
function insertBlock(text: string, at: number, markdown: string) {
  const before = text.slice(0, at);
  const after = text.slice(at);
  const lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
  const trail = after.startsWith("\n\n") ? "" : !after || after.startsWith("\n") ? "\n" : "\n\n";
  const head = before + lead + markdown + trail;
  return { text: head + after, caret: head.length };
}

async function imageFileToPng(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, MAX_IMAGE_WIDTH / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Could not read the image"))), "image/png")
  );
}

function NotesEditor({
  lessonId,
  initial,
  apiRef,
  exportTitle,
}: {
  lessonId: string;
  initial: string;
  apiRef?: React.Ref<NotesApi>;
  exportTitle?: string;
}) {
  const { value, setValue, dirty, saving, failed, saveError, saveNow, queued } = useNoteAutosave(
    { scope: "lesson", scopeId: lessonId, kind: "notes" },
    initial
  );
  const { mutateAsync: uploadAsset, isPending: uploading, error: uploadError } = useUploadAsset();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const setTextareaRef = useCallback((el: HTMLTextAreaElement | null) => {
    textareaRef.current = el;
  }, []);
  const hasCursor = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const insert = useCallback((markdown: string) => {
    const textarea = textareaRef.current;
    setValue((current) => {
      const at = textarea && hasCursor.current ? textarea.selectionEnd : current.length;
      const { text, caret } = insertBlock(current, at, markdown);
      requestAnimationFrame(() => {
        if (!textarea) return;
        textarea.setSelectionRange(caret, caret);
      });
      return text;
    });
  }, [setValue]);

  useImperativeHandle(apiRef, () => ({ insert }), [insert]);

  const handleImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const image = await imageFileToPng(file);
      const asset = await uploadAsset({ meta: { scope: "lesson", scopeId: lessonId }, image });
      insert(`![${file.name.replace(/[[\]]/g, "")}](${asset.url})`);
    } catch {
      // the error is shown from the mutation state
    }
  };

  const status = saving ? (
    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
      <Loader2 className="w-3 h-3 animate-spin" /> Saving
    </span>
  ) : failed ? (
    <button
      type="button"
      onClick={() => saveNow(value)}
      className="text-[10px] text-destructive flex items-center gap-1 cursor-pointer"
      title={errorMessage(saveError, "Save failed")}
    >
      <AlertCircle className="w-3 h-3" /> Retry save
    </button>
  ) : dirty ? (
    <span className="text-[10px] text-muted-foreground">Unsaved</span>
  ) : queued ? (
    <span
      className="text-[10px] text-amber-600 dark:text-amber-400 flex items-center gap-1"
      title="Saved on this device. It will sync to the server automatically."
    >
      <CloudOff className="w-3 h-3" /> Saved offline
    </span>
  ) : (
    <span className="text-[10px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
      <CheckCircle2 className="w-3 h-3" /> Saved
    </span>
  );

  return (
    <div className="flex flex-col h-full min-h-0">
      {uploadError && (
        <div className="px-3 py-1.5 text-xs text-destructive bg-destructive/10 border-b border-border">
          {errorMessage(uploadError, "Could not upload the image")}
        </div>
      )}
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImage} />
      <MarkdownMathEditor
        value={value}
        onChange={setValue}
        onTextareaRef={setTextareaRef}
        helperText="Markdown & LaTeX"
        exportTitle={exportTitle}
        placeholder={"Write notes with $inline$ and $$block$$ math.\nUse Snip on the PDF to add a diagram here."}
        onFocus={() => {
          hasCursor.current = true;
        }}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault();
            if (dirty) saveNow(value);
          }
        }}
        actions={
          <>
            {status}
            <Button
              variant="ghost"
              size="icon-xs"
              title="Insert an image"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ImagePlus className="w-3.5 h-3.5" />}
            </Button>
          </>
        }
      />
    </div>
  );
}
