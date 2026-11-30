import React, { Suspense } from "react";
import { PaperWorkspaceClient } from "./paper-workspace-client";
import { WorkspaceSkeleton } from "@/components/common/skeletons";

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
