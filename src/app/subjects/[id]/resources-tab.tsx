"use client";

import React from "react";
import { ResourceLibrary } from "@/components/hierarchy/resource-library";
import { useResources } from "@/hooks/use-hierarchy";

export function ResourcesTab({ subjectId, canEdit }: { subjectId: string; canEdit: boolean }) {
  return (
    <ResourceLibrary
      home={{ scope: "subject", id: subjectId }}
      query={useResources(subjectId)}
      title="PDF library"
      emptyDescription="Add previous-year papers, the syllabus PDF or textbooks. You'll open them next to your lesson notes."
      canEdit={canEdit}
    />
  );
}
