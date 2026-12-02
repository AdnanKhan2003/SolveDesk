"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, ExternalLink, FileText, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/empty-state";
import { ConfirmDialog } from "@/components/hierarchy/confirm-dialog";
import { FormDialog, type FormValues } from "@/components/hierarchy/form-dialog";
import {
  errorMessage,
  useCreateNode,
  useDeleteNode,
  useResources,
  useUpdateNode,
  useUploadResourcePdf,
} from "@/hooks/use-hierarchy";
import { RESOURCE_KIND_LABELS, type Resource, type ResourceKind } from "@/lib/api-types";

const fields = [
  { name: "title", label: "Title", placeholder: "e.g. CET 2023 paper", required: true, maxLength: 200 },
  {
    name: "kind",
    label: "Type",
    type: "select" as const,
    options: (Object.keys(RESOURCE_KIND_LABELS) as ResourceKind[]).map((k) => ({ value: k, label: RESOURCE_KIND_LABELS[k] })),
  },
  { name: "examYear", label: "Exam year", type: "number" as const, placeholder: "Optional, e.g. 2023", min: 1950, max: 2100 },
];

const toInput = (v: FormValues) => ({
  title: v.title,
  kind: (v.kind || "other") as ResourceKind,
  ...(v.examYear ? { examYear: Number(v.examYear) } : {}),
});

export function ResourcesTab({ subjectId, canEdit }: { subjectId: string; canEdit: boolean }) {
  const { data: resources = [], isLoading, error } = useResources(subjectId);
  const create = useCreateNode<Resource>("resource", subjectId);
  const update = useUpdateNode("resource");
  const remove = useDeleteNode("resource");
  const upload = useUploadResourcePdf();

  const [creating, setCreating] = useState(false);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [uploadTarget, setUploadTarget] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const rowFileInput = useRef<HTMLInputElement>(null);

  const editing = resources.find((r) => r.id === editingId);
  const deleting = resources.find((r) => r.id === deletingId);

  const pickFileFor = (id: string) => {
    setUploadTarget(id);
    setUploadError(null);
    rowFileInput.current?.click();
  };

  const onRowFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !uploadTarget) return;
    try {
      await upload.mutateAsync({ id: uploadTarget, file });
    } catch (err) {
      setUploadError(errorMessage(err, "Could not upload the PDF"));
    } finally {
      setUploadTarget(null);
    }
  };

  const addButton = canEdit ? (
    <Button size="sm" className="gap-1.5" onClick={() => { setNewFile(null); setCreating(true); }}>
      <Plus className="w-3.5 h-3.5" />
      Add resource
    </Button>
  ) : null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">PDF library</h2>
        {resources.length > 0 && addButton}
      </div>

      <input ref={rowFileInput} type="file" accept="application/pdf,.pdf" className="hidden" onChange={onRowFile} />

      {uploadError && (
        <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-md flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <p className="text-xs text-destructive">{errorMessage(error, "Could not load resources")}</p>
      ) : resources.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No resources yet"
          description="Add previous-year papers, the syllabus PDF or textbooks. You'll open them next to your lesson notes."
          action={addButton}
        />
      ) : (
        <ul className="rounded-xl border border-border bg-card divide-y divide-border overflow-hidden">
          {resources.map((r) => (
            <li key={r.id} className="flex items-center gap-2 px-3 sm:px-4 py-3">
              <FileText className="w-4 h-4 text-muted-foreground shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground truncate">{r.title}</p>
                <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                  <Badge variant="outline" className="text-[10px]">{RESOURCE_KIND_LABELS[r.kind]}</Badge>
                  {r.examYear && <span className="text-[11px] text-muted-foreground">{r.examYear}</span>}
                  {!r.hasFile && <span className="text-[11px] text-amber-600 dark:text-amber-400">No PDF uploaded</span>}
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
                {r.hasFile && (
                  <a
                    href={`/api/v1/resources/${r.id}/pdf`}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open PDF"
                    className="inline-flex items-center justify-center size-6 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                {canEdit && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title={r.hasFile ? "Replace PDF" : "Upload PDF"}
                      disabled={upload.isPending}
                      onClick={() => pickFileFor(r.id)}
                    >
                      {upload.isPending && uploadTarget === r.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Upload className="w-3.5 h-3.5" />
                      )}
                    </Button>
                    <Button variant="ghost" size="icon-xs" title="Edit" onClick={() => setEditingId(r.id)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title="Delete"
                      className="hover:text-destructive"
                      onClick={() => setDeletingId(r.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <FormDialog
        open={creating}
        onOpenChange={setCreating}
        title="Add resource"
        submitLabel="Create"
        fields={fields}
        initialValues={{ kind: "pyq" }}
        onSubmit={async (v) => {
          const created = await create.mutateAsync(toInput(v));
          if (newFile) await upload.mutateAsync({ id: created.id, file: newFile });
        }}
      >
        <label className="block space-y-1.5">
          <span className="text-xs font-medium text-foreground">PDF file</span>
          <input
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => setNewFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs text-muted-foreground file:mr-2 file:rounded-md file:border-0 file:bg-muted file:px-2 file:py-1 file:text-xs file:text-foreground"
          />
          <span className="text-[11px] text-muted-foreground">Optional now; you can upload it later. Up to 25 MB.</span>
        </label>
      </FormDialog>

      <FormDialog
        key={editingId ?? "none"}
        open={editingId !== null}
        onOpenChange={(open) => !open && setEditingId(null)}
        title="Edit resource"
        submitLabel="Save"
        fields={fields}
        initialValues={
          editing
            ? { title: editing.title, kind: editing.kind, examYear: editing.examYear ? String(editing.examYear) : "" }
            : undefined
        }
        onSubmit={(v) =>
          update.mutateAsync({
            id: editingId as string,
            input: { ...toInput(v), examYear: v.examYear ? Number(v.examYear) : null },
          })
        }
      />

      <ConfirmDialog
        open={deletingId !== null}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title={`Delete ${deleting?.title ?? "resource"}?`}
        description="This permanently deletes the resource and its PDF. Snips already taken from it stay in your notes."
        onConfirm={() => remove.mutateAsync(deletingId as string)}
      />
    </section>
  );
}
