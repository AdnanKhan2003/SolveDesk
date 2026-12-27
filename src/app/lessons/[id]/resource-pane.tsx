"use client";

import React, { useState } from "react";
import { FileText, Plus } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { ResourceDialog } from "@/components/hierarchy/resource-dialog";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PdfViewer, type SnipResult } from "@/components/workspace/pdf-viewer";
import { errorMessage, useLessonResources } from "@/hooks/use-hierarchy";
import type { TopicResource } from "@/lib/api-types";

interface ResourcePaneProps {
  lessonId: string;
  subjectId: string;
  canEdit: boolean;
  onSnip?: (snip: SnipResult & { resourceId: string }) => Promise<void>;
}

const storageKey = (lessonId: string) => `solvedesk:lesson-resource:${lessonId}`;

function readStored(lessonId: string): string | null {
  try {
    return localStorage.getItem(storageKey(lessonId));
  } catch {
    return null;
  }
}

// "Textbook · Unit 5 · p. 210-248"
function optionLabel({ title, examYear, link: { label, startPage, endPage } }: TopicResource): string {
  const pages = startPage && (endPage && endPage !== startPage ? `p. ${startPage}-${endPage}` : `p. ${startPage}`);
  return [title, examYear, label, pages].filter(Boolean).join(" · ");
}

export function ResourcePane({ lessonId, subjectId, canEdit, onSnip }: ResourcePaneProps) {
  const { data: resources, error } = useLessonResources(lessonId);
  const [chosen, setChosen] = useState<string | null>(() => readStored(lessonId));
  const [adding, setAdding] = useState(false);

  const choose = (id: string) => {
    setChosen(id);
    try {
      localStorage.setItem(storageKey(lessonId), id);
    } catch {}
  };

  if (!resources) {
    if (error) return <p className="p-4 text-xs text-destructive">{errorMessage(error, "Could not load PDFs")}</p>;
    return <Skeleton className="h-full w-full rounded-none" />;
  }

  // closest first, so the first one is the default
  const selected = resources.find((r) => r.id === chosen) ?? resources[0];

  return (
    <div className="flex flex-col h-full min-h-0">
      {selected ? (
        <>
          <div className="h-10 px-2 sm:px-3 border-b border-border bg-card flex items-center gap-2 shrink-0">
            <FileText className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
            <select
              aria-label="PDF to show"
              value={selected.id}
              onChange={(e) => choose(e.target.value)}
              className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs text-foreground"
            >
              {resources.map((r) => (
                <option key={r.id} value={r.id}>
                  {optionLabel(r)}
                </option>
              ))}
            </select>
            {canEdit && (
              <Button variant="outline" size="sm" onClick={() => setAdding(true)}>
                <Plus />
                Add PDF
              </Button>
            )}
          </div>
          <div className="flex-1 min-h-0">
            <PdfViewer
              key={`${selected.id}:${selected.fileVersion}`}
              resourceId={selected.id}
              fileVersion={selected.fileVersion}
              title={selected.title}
              initialPage={selected.link.startPage ?? undefined}
              readOnly={!canEdit}
              onSnip={onSnip ? (snip) => onSnip({ ...snip, resourceId: selected.id }) : undefined}
            />
          </div>
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center p-4">
          <EmptyState
            icon={FileText}
            title="No PDF for this lesson"
            description="PDFs linked to this lesson, its unit, subject or semester show up here."
            action={
              canEdit && (
                <Button size="sm" onClick={() => setAdding(true)}>
                  <Plus />
                  Add PDF
                </Button>
              )
            }
            className="max-w-sm"
          />
        </div>
      )}
      {canEdit && (
        <ResourceDialog
          open={adding}
          onOpenChange={setAdding}
          home={{ scope: "subject", id: subjectId }}
          defaultTarget={{ scope: "lesson", scopeId: lessonId }}
        />
      )}
    </div>
  );
}
