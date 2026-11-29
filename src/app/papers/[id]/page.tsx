import React, { Suspense } from "react";
import { PaperWorkspaceClient } from "./paper-workspace-client";
import { WorkspaceSkeleton } from "@/components/common/skeletons";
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
    <Suspense fallback={<WorkspaceSkeleton />}>
      <PaperWorkspaceClient paperId={id} />
    </Suspense>
  );
}
