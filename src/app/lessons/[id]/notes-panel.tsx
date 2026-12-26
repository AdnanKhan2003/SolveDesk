"use client";

import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, ImagePlus, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MarkdownMathEditor } from "@/components/workspace/markdown-math-editor";
import { MathPreview } from "@/components/workspace/math-preview";
import { errorMessage, useNote, useSaveNote, useUploadAsset } from "@/hooks/use-hierarchy";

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
  if (error || !note) return <p className="p-4 text-xs text-destructive">{errorMessage(error, "Could not load notes")}</p>;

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

const AUTOSAVE_MS = 1500;
const MAX_IMAGE_WIDTH = 2000;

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
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [failedValue, setFailedValue] = useState<string | null>(null);
  const { mutate: saveNote, isPending: saving, error: saveError } = useSaveNote();
  const { mutateAsync: uploadAsset, isPending: uploading, error: uploadError } = useUploadAsset();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const hasCursor = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dirty = value !== saved;

  const saveNow = useCallback(
    (body: string) =>
      saveNote(
        { scope: "lesson", scopeId: lessonId, kind: "notes", bodyMarkdown: body },
        {
          onSuccess: (doc) => {
            setSaved(doc.bodyMarkdown);
            setFailedValue(null);
          },
          onError: () => setFailedValue(body),
        }
      ),
    [saveNote, lessonId]
  );

  useEffect(() => {
    if (!dirty || saving || value === failedValue) return;
    const timer = setTimeout(() => saveNow(value), AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [dirty, saving, value, failedValue, saveNow]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const insert = useCallback((markdown: string) => {
    const textarea = textareaRef.current;
    setValue((current) => {
      const at = textarea && hasCursor.current ? textarea.selectionEnd : current.length;
      const before = current.slice(0, at);
      const after = current.slice(at);
      const block = `${before && !before.endsWith("\n") ? "\n" : ""}${markdown}\n`;
      const next = before + block + after;
      requestAnimationFrame(() => {
        if (!textarea) return;
        const caret = before.length + block.length;
        textarea.setSelectionRange(caret, caret);
      });
      return next;
    });
  }, []);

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
  ) : failedValue !== null && value === failedValue ? (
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
        textareaRef={textareaRef}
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
