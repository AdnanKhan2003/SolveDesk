import React, { Suspense } from "react";
import { PaperWorkspaceClient } from "./paper-workspace-client";
import { defaultPapers } from "@/lib/store";

export function generateStaticParams() {
  return defaultPapers.map((paper) => ({
    id: paper.id,
  }));
}

export default async function PaperPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <Suspense
      fallback={
        <div className="flex h-full items-center justify-center p-8 text-muted-foreground text-sm">
          Loading workspace...
        </div>
      }
    >
      <PaperWorkspaceClient paperId={id} />
    </Suspense>
  );
}
