"use client";

import React, { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus, Sigma, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ConfirmDialog } from "@/components/hierarchy/confirm-dialog";
import { FormDialog, type FormValues } from "@/components/hierarchy/form-dialog";
import { moveId } from "@/components/hierarchy/node-list";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { MathPreview } from "@/components/workspace/math-preview";
import {
  errorMessage,
  useCreateFormula,
  useDeleteFormula,
  useFormulas,
  useReorder,
  useUpdateFormula,
} from "@/hooks/use-hierarchy";
import type { FormulaScope } from "@/lib/api-types";

const fields = [
  { name: "title", label: "Title", placeholder: "e.g. Bayes' theorem", required: true, maxLength: 200 },
  { name: "latex", label: "Formula (LaTeX)", placeholder: "P(A|B) = \\frac{P(B|A)P(A)}{P(B)}", required: true, maxLength: 5000 },
  { name: "description", label: "Note", placeholder: "Optional: when to use it", maxLength: 1000 },
];

const toInput = (v: FormValues) => ({
  title: v.title?.trim() ?? "",
  latex: v.latex?.trim() ?? "",
  description: v.description?.trim() ?? "",
});

interface FormulasPanelProps {
  scope: FormulaScope;
  scopeId: string;
  canEdit: boolean;
}

export function FormulasPanel({ scope, scopeId, canEdit }: FormulasPanelProps) {
  const { data: formulas = [], isLoading, error } = useFormulas(scope, scopeId);
  const create = useCreateFormula(scope, scopeId);
  const update = useUpdateFormula();
  const remove = useDeleteFormula();
  const reorder = useReorder("formula");
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const editing = formulas.find((f) => f.id === editingId);
  const deleting = formulas.find((f) => f.id === deletingId);

  if (isLoading) return <Skeleton className="h-full w-full rounded-none" />;
  if (error) return <p className="p-4 text-xs text-destructive">{errorMessage(error, "Could not load formulas")}</p>;

  return (
    <div className="h-full overflow-auto p-3 sm:p-4 space-y-3">
      {canEdit && formulas.length > 0 && (
        <div className="flex justify-end">
          <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
            <Plus className="w-3.5 h-3.5" /> Add formula
          </Button>
        </div>
      )}

      {reorder.isError && (
        <p className="text-xs text-destructive">{errorMessage(reorder.error, "Could not change the order")}</p>
      )}

      {formulas.length === 0 ? (
        <EmptyState
          icon={Sigma}
          title="No formulas yet"
          description="Keep the formulas for this lesson in one place for quick revision."
          action={
            canEdit ? (
              <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
                <Plus className="w-3.5 h-3.5" /> Add formula
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {formulas.map((f, index) => (
            <li key={f.id} className="rounded-xl border border-border bg-card p-3 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-xs font-semibold text-foreground pt-1">{f.title}</h3>
                {canEdit && (
                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title="Move up"
                      disabled={reorder.isPending || index === 0}
                      onClick={() => reorder.mutate(moveId(formulas.map((x) => x.id), f.id, -1))}
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title="Move down"
                      disabled={reorder.isPending || index === formulas.length - 1}
                      onClick={() => reorder.mutate(moveId(formulas.map((x) => x.id), f.id, 1))}
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon-xs" title="Edit" onClick={() => setEditingId(f.id)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title="Delete"
                      className="hover:text-destructive"
                      onClick={() => setDeletingId(f.id)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              <MathPreview content={`$$\n${f.latex}\n$$`} />
              {f.description && <p className="text-[11px] text-muted-foreground">{f.description}</p>}
            </li>
          ))}
        </ul>
      )}

      <FormDialog
        open={creating}
        onOpenChange={setCreating}
        title="Add formula"
        submitLabel="Add"
        fields={fields}
        onSubmit={(v) => create.mutateAsync(toInput(v))}
      />
      <FormDialog
        key={editingId ?? "none"}
        open={editingId !== null}
        onOpenChange={(open) => !open && setEditingId(null)}
        title="Edit formula"
        submitLabel="Save"
        fields={fields}
        initialValues={editing ? { title: editing.title, latex: editing.latex, description: editing.description } : undefined}
        onSubmit={(v) => update.mutateAsync({ id: editingId as string, input: toInput(v) })}
      />
      <ConfirmDialog
        open={deletingId !== null}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title={`Delete ${deleting?.title ?? "formula"}?`}
        description="This permanently deletes the formula."
        onConfirm={() => remove.mutateAsync(deletingId as string)}
      />
    </div>
  );
}
