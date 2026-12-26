"use client";

import React, { useRef, useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { AlertCircle, ExternalLink, FileText, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/common/empty-state";
import { ConfirmDialog } from "@/components/hierarchy/confirm-dialog";
import { PlaceName, ResourceDialog, type ResourceHome } from "@/components/hierarchy/resource-dialog";
import { errorMessage, useDeleteNode, useUploadResourcePdf } from "@/hooks/use-hierarchy";
import { RESOURCE_KIND_LABELS, type Resource, type ResourceLink } from "@/lib/api-types";

const pagesText = ({ startPage, endPage }: ResourceLink) =>
  !startPage ? "" : !endPage ? `, from p. ${startPage}` : endPage === startPage ? `, p. ${startPage}` : `, p. ${startPage}-${endPage}`;

interface ResourceLibraryProps {
  home: ResourceHome;
  query: UseQueryResult<Resource[]>;
  title: string;
  emptyDescription: string;
  canEdit: boolean;
}

export function ResourceLibrary({ home, query, title, emptyDescription, canEdit }: ResourceLibraryProps) {
  const { data: resources, isLoading, error } = query;
  const remove = useDeleteNode("resource");
  const upload = useUploadResourcePdf();

  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [replacing, setReplacing] = useState<{ resource: Resource; file: File } | null>(null);
  const [uploadTarget, setUploadTarget] = useState<Resource | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const rowFileInput = useRef<HTMLInputElement>(null);

  const editing = resources?.find((r) => r.id === editingId);
  const deleting = resources?.find((r) => r.id === deletingId);

  const pickFileFor = (resource: Resource) => {
    setUploadTarget(resource);
    setUploadError(null);
    rowFileInput.current?.click();
  };

  const onRowFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !uploadTarget) return;
    if (uploadTarget.hasFile) {
      setReplacing({ resource: uploadTarget, file });
      return;
    }
    try {
      await upload.mutateAsync({ id: uploadTarget.id, file });
    } catch (err) {
      setUploadError(errorMessage(err, "Could not upload the PDF"));
    }
  };

  const addButton = canEdit ? (
    <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
      <Plus className="w-3.5 h-3.5" />
      Add resource
    </Button>
  ) : null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">{title}</h2>
        {!!resources?.length && addButton}
      </div>

      <input
        ref={rowFileInput}
        type="file"
        accept="application/pdf,.pdf"
        aria-label="PDF file"
        className="hidden"
        onChange={onRowFile}
      />

      {uploadError && (
        <div
          role="alert"
          className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-md flex items-center gap-2"
        >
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
      ) : !resources ? (
        <p className="text-xs text-destructive">{errorMessage(error, "Could not load resources")}</p>
      ) : resources.length === 0 ? (
        <EmptyState icon={FileText} title="No resources yet" description={emptyDescription} action={addButton} />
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
                  {r.links.length === 0 && (
                    <span className="text-[11px] text-amber-600 dark:text-amber-400">Not linked</span>
                  )}
                </div>
                {r.links.length > 0 && (
                  <p className="text-[11px] text-muted-foreground mt-0.5 break-words">
                    {r.links.map((link, i) => (
                      <React.Fragment key={link.id}>
                        {i > 0 && "; "}
                        <PlaceName home={home} scope={link.scope} scopeId={link.scopeId} />
                        {pagesText(link)}
                      </React.Fragment>
                    ))}
                  </p>
                )}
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
                      onClick={() => pickFileFor(r)}
                    >
                      {upload.isPending && uploadTarget?.id === r.id ? (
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

      <ResourceDialog open={creating} onOpenChange={setCreating} home={home} />
      {editing && (
        <ResourceDialog
          key={editing.id}
          open
          onOpenChange={(open) => !open && setEditingId(null)}
          home={home}
          resource={editing}
        />
      )}

      <ConfirmDialog
        open={replacing !== null}
        onOpenChange={(open) => !open && setReplacing(null)}
        title={`Replace the PDF of ${replacing?.resource.title ?? "resource"}?`}
        description={`"${replacing?.file.name ?? "The new file"}" takes the place of the current PDF. This permanently clears the annotations on it and the page ranges under "Applies to". Snips already taken from it stay in your notes.`}
        confirmLabel="Replace"
        onConfirm={async () => {
          if (replacing) await upload.mutateAsync({ id: replacing.resource.id, file: replacing.file });
        }}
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
