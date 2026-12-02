"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FileText } from "lucide-react";
import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PdfViewer, type SnipResult } from "@/components/workspace/pdf-viewer";
import { errorMessage, useResources } from "@/hooks/use-hierarchy";
import { RESOURCE_KIND_LABELS } from "@/lib/api-types";

interface ResourcePaneProps {
  lessonId: string;
  subjectId: string;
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

export function ResourcePane({ lessonId, subjectId, onSnip }: ResourcePaneProps) {
  const { data: resources = [], isLoading, error } = useResources(subjectId);
  const [chosen, setChosen] = useState<string | null>(() => readStored(lessonId));

  const withFile = resources.filter((r) => r.hasFile);
  const selected = withFile.find((r) => r.id === chosen) ?? withFile[0];

  const choose = (id: string) => {
    setChosen(id);
    try {
      localStorage.setItem(storageKey(lessonId), id);
    } catch {}
  };

  if (isLoading) return <Skeleton className="h-full w-full rounded-none" />;
  if (error) return <p className="p-4 text-xs text-destructive">{errorMessage(error, "Could not load resources")}</p>;

  if (!selected) {
    return (
      <div className="h-full flex items-center justify-center p-4">
        <EmptyState
          icon={FileText}
          title="No PDFs for this subject"
          description="Upload previous-year papers, the syllabus or a textbook in the subject's Resources tab to read them here."
          action={
            <Link href={`/subjects/${subjectId}`}>
              <Button size="sm">Open subject</Button>
            </Link>
          }
          className="max-w-sm"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="h-10 px-2 sm:px-3 border-b border-border bg-card flex items-center gap-2 shrink-0">
        <FileText className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <select
          aria-label="PDF to show"
          value={selected.id}
          onChange={(e) => choose(e.target.value)}
          className="h-7 min-w-0 flex-1 rounded-md border border-input bg-background px-2 text-xs text-foreground"
        >
          {withFile.map((r) => (
            <option key={r.id} value={r.id}>
              {r.title} · {RESOURCE_KIND_LABELS[r.kind]}
              {r.examYear ? ` ${r.examYear}` : ""}
            </option>
          ))}
        </select>
      </div>
      <div className="flex-1 min-h-0">
        <PdfViewer
          key={selected.id}
          resourceId={selected.id}
          onSnip={onSnip ? (snip) => onSnip({ ...snip, resourceId: selected.id }) : undefined}
        />
      </div>
    </div>
  );
}
