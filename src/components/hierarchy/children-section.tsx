"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/hierarchy/confirm-dialog";
import { FormDialog, type FormField, type FormValues } from "@/components/hierarchy/form-dialog";
import { NodeList, type NodeItem } from "@/components/hierarchy/node-list";
import { errorMessage } from "@/hooks/use-hierarchy";

interface ChildrenSectionProps {
  title: string;
  noun: string;
  items: NodeItem[];
  isLoading: boolean;
  error?: unknown;
  canEdit: boolean;
  fields: FormField[];
  defaultValues?: FormValues;
  valuesFor: (id: string) => FormValues;
  onCreate: (values: FormValues) => Promise<unknown>;
  onUpdate: (id: string, values: FormValues) => Promise<unknown>;
  onDelete: (id: string) => Promise<unknown>;
  deleteWarning: string;
  onMove?: (id: string, direction: -1 | 1) => void;
  moving?: boolean;
  moveError?: unknown;
  empty: { icon: React.ComponentType<{ className?: string }>; title: string; description: string };
}

export function ChildrenSection({
  title,
  noun,
  items,
  isLoading,
  error,
  canEdit,
  fields,
  defaultValues,
  valuesFor,
  onCreate,
  onUpdate,
  onDelete,
  deleteWarning,
  onMove,
  moving,
  moveError,
  empty,
}: ChildrenSectionProps) {
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const deleting = items.find((i) => i.id === deletingId);
  const addButton = canEdit ? (
    <Button size="sm" className="gap-1.5" onClick={() => setCreating(true)}>
      <Plus className="w-3.5 h-3.5" />
      Add {noun}
    </Button>
  ) : null;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">{title}</h2>
        {items.length > 0 && addButton}
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      ) : error ? (
        <p className="text-xs text-destructive">{(error as { message?: string })?.message || `Could not load ${title.toLowerCase()}`}</p>
      ) : (
        <>
          {!!moveError && (
            <p className="text-xs text-destructive">{errorMessage(moveError, "Could not change the order")}</p>
          )}
          <NodeList
            items={items}
            onEdit={canEdit ? setEditingId : undefined}
            onDelete={canEdit ? setDeletingId : undefined}
            onMove={canEdit ? onMove : undefined}
            moving={moving}
            empty={{ ...empty, action: addButton }}
          />
        </>
      )}

      <FormDialog
        open={creating}
        onOpenChange={setCreating}
        title={`Add ${noun}`}
        submitLabel="Create"
        fields={fields}
        initialValues={defaultValues}
        onSubmit={onCreate}
      />
      <FormDialog
        key={editingId ?? "none"}
        open={editingId !== null}
        onOpenChange={(open) => !open && setEditingId(null)}
        title={`Edit ${noun}`}
        submitLabel="Save"
        fields={fields}
        initialValues={editingId ? valuesFor(editingId) : undefined}
        onSubmit={(values) => onUpdate(editingId as string, values)}
      />
      <ConfirmDialog
        open={deletingId !== null}
        onOpenChange={(open) => !open && setDeletingId(null)}
        title={`Delete ${deleting?.title ?? noun}?`}
        description={deleteWarning}
        onConfirm={() => onDelete(deletingId as string)}
      />
    </section>
  );
}
