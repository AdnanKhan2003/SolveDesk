"use client";

import React, { useState } from "react";
import { PageShell } from "@/components/hierarchy/page-shell";
import { useCanEdit, useSubject } from "@/hooks/use-hierarchy";
import { cn } from "@/lib/utils";
import { LessonsTab } from "./lessons-tab";
import { ResourcesTab } from "./resources-tab";
import { SyllabusTab } from "./syllabus-tab";

const TABS = [
  { id: "lessons", label: "Lessons" },
  { id: "resources", label: "Resources" },
  { id: "syllabus", label: "Syllabus" },
] as const;

type TabId = (typeof TABS)[number]["id"];

export function SubjectView({ id }: { id: string }) {
  const { data: subject, error } = useSubject(id);
  const canEdit = useCanEdit(subject?.userId);
  const [tab, setTab] = useState<TabId>("lessons");

  return (
    <PageShell
      level="subject"
      id={id}
      title={subject?.name ?? (error ? "Subject not found" : "Loading...")}
      subtitle={subject?.code ?? undefined}
    >
      <div className="flex items-center gap-1 border-b border-border" role="tablist">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={cn(
              "px-3 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer",
              tab === t.id
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "lessons" && <LessonsTab subjectId={id} canEdit={canEdit} />}
      {tab === "resources" && <ResourcesTab subjectId={id} canEdit={canEdit} />}
      {tab === "syllabus" && <SyllabusTab subjectId={id} canEdit={canEdit} />}
    </PageShell>
  );
}
