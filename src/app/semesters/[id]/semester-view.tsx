"use client";

import React from "react";
import { BookOpen } from "lucide-react";
import { ChildrenSection } from "@/components/hierarchy/children-section";
import { moveId } from "@/components/hierarchy/node-list";
import { PageShell } from "@/components/hierarchy/page-shell";
import { ProgressBar } from "@/components/common/progress-bar";
import {
  useCanEdit,
  useCreateNode,
  useDeleteNode,
  useProgress,
  useReorder,
  useSemester,
  useSubjects,
  useUpdateNode,
} from "@/hooks/use-hierarchy";

const fields = [
  { name: "name", label: "Subject name", placeholder: "e.g. Operating Systems", required: true, maxLength: 160 },
  { name: "code", label: "Code", placeholder: "Optional, e.g. CS301", maxLength: 40 },
];

const toInput = (v: Record<string, string>) => ({
  name: v.name,
  ...(v.code?.trim() ? { code: v.code.trim() } : {}),
});

export function SemesterView({ id }: { id: string }) {
  const { data: semester, error: semesterError } = useSemester(id);
  const { data: subjects = [], isLoading, error } = useSubjects(id);
  const { data: progress = [] } = useProgress();
  const canEdit = useCanEdit(semester?.userId);
  const create = useCreateNode("subject", id);
  const update = useUpdateNode("subject");
  const remove = useDeleteNode("subject");
  const reorder = useReorder("subject");

  return (
    <PageShell
      level="semester"
      id={id}
      title={semester?.label ?? (semesterError ? "Semester not found" : "Loading...")}
      subtitle="Subjects in this semester"
    >
      <ChildrenSection
        title="Subjects"
        noun="subject"
        items={subjects.map((s) => {
          const p = progress.find((x) => x.subjectId === s.id);
          return {
            id: s.id,
            href: `/subjects/${s.id}`,
            title: s.name,
            subtitle: s.code ?? undefined,
            meta: p && p.total > 0 ? (
              <div className="w-28 hidden xs:block">
                <ProgressBar value={p.done} total={p.total} showLabel size="xs" />
              </div>
            ) : undefined,
          };
        })}
        isLoading={isLoading}
        error={error}
        canEdit={canEdit}
        fields={fields}
        valuesFor={(subjectId) => {
          const s = subjects.find((x) => x.id === subjectId);
          return { name: s?.name ?? "", code: s?.code ?? "" };
        }}
        onCreate={(v) => create.mutateAsync(toInput(v))}
        onUpdate={(subjectId, v) => update.mutateAsync({ id: subjectId, input: toInput(v) })}
        onDelete={(subjectId) => remove.mutateAsync(subjectId)}
        onMove={(subjectId, dir) => reorder.mutate(moveId(subjects.map((s) => s.id), subjectId, dir))}
        moving={reorder.isPending}
        moveError={reorder.error}
        deleteWarning="This permanently deletes the subject with its lessons, syllabus, notes, formulas and uploaded PDFs."
        empty={{ icon: BookOpen, title: "No subjects yet", description: "Add the subjects you study this semester." }}
      />
    </PageShell>
  );
}
