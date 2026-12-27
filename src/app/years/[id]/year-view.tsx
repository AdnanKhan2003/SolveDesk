"use client";

import React from "react";
import { Layers } from "lucide-react";
import { ChildrenSection } from "@/components/hierarchy/children-section";
import { PageShell } from "@/components/hierarchy/page-shell";
import {
  useCanEdit,
  useCreateNode,
  useDeleteNode,
  usePath,
  useSemesters,
  useUpdateNode,
  useYear,
} from "@/hooks/use-hierarchy";
import { hierarchyHref } from "@/lib/hierarchy-routes";

const fields = [
  { name: "number", label: "Semester number", type: "number" as const, required: true, min: 1, max: 20 },
  { name: "label", label: "Label", placeholder: "Defaults to Semester <number>", maxLength: 80 },
];

const toInput = (v: Record<string, string>) => ({
  number: Number(v.number),
  ...(v.label?.trim() ? { label: v.label.trim() } : {}),
});

export function YearView({ id }: { id: string }) {
  const { data: year, error: yearError } = useYear(id);
  const { data: path = [] } = usePath("year", id);
  const { data: semesters = [], isLoading, error } = useSemesters(id);
  const canEdit = useCanEdit(year?.userId);
  const create = useCreateNode("semester", id);
  const update = useUpdateNode("semester");
  const remove = useDeleteNode("semester");

  return (
    <PageShell
      level="year"
      id={id}
      title={year?.label ?? (yearError ? "Year not found" : "Loading...")}
      subtitle="Semesters in this year"
    >
      <ChildrenSection
        title="Semesters"
        noun="semester"
        items={semesters.map((s) => ({
          id: s.id,
          href: hierarchyHref([...path, { level: "semester", slug: s.slug }]),
          title: s.label,
          subtitle: `Semester ${s.number}`,
        }))}
        isLoading={isLoading}
        error={error}
        canEdit={canEdit}
        fields={fields}
        defaultValues={{ number: String((semesters.at(-1)?.number ?? 0) + 1) }}
        valuesFor={(semId) => {
          const s = semesters.find((x) => x.id === semId);
          return { number: String(s?.number ?? ""), label: s?.label ?? "" };
        }}
        onCreate={(v) => create.mutateAsync(toInput(v))}
        onUpdate={(semId, v) => update.mutateAsync({ id: semId, input: toInput(v) })}
        onDelete={(semId) => remove.mutateAsync(semId)}
        deleteWarning="This permanently deletes the semester with its subjects, lessons, notes, formulas and uploaded files."
        empty={{ icon: Layers, title: "No semesters yet", description: "Add the semesters in this year." }}
      />
    </PageShell>
  );
}
