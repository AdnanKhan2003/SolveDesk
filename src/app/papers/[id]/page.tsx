import React, { Suspense } from "react";
import type { Metadata } from "next";
import { PaperWorkspaceClient } from "./paper-workspace-client";
import { WorkspaceSkeleton } from "@/components/common/skeletons";
import { defaultPapers } from "@/lib/store";
import { papersRepository } from "@/repositories/papers.repository";

export function generateStaticParams() {
  return defaultPapers.map((paper) => ({
    id: paper.id,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const fallback = defaultPapers.find((p) => p.id === id);
  try {
    const dbPaper = await papersRepository.findById(id);
    if (dbPaper?.paper?.title) {
      return { title: dbPaper.paper.title };
    }
  } catch {
    // Fallback when DB is unreachable during static build
  }
  return { title: fallback?.title || "Question Paper" };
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
