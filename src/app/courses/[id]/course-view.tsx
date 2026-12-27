"use client";

import React from "react";
import { CalendarRange } from "lucide-react";
import { ChildrenSection } from "@/components/hierarchy/children-section";
import { PageShell } from "@/components/hierarchy/page-shell";
import { hierarchyHrefFromSlugs } from "@/lib/hierarchy-routes";
import {
  useCanEdit,
  useCourse,
  useCreateNode,
  useDeleteNode,
  useUpdateNode,
  useYears,
} from "@/hooks/use-hierarchy";

const fields = [
  { name: "number", label: "Year number", type: "number" as const, required: true, min: 1, max: 10 },
  { name: "label", label: "Label", placeholder: "Defaults to Year <number>", maxLength: 80 },
];

const toInput = (v: Record<string, string>) => ({
  number: Number(v.number),
  ...(v.label?.trim() ? { label: v.label.trim() } : {}),
});

export function CourseView({ id }: { id: string }) {
  const { data: course, error: courseError } = useCourse(id);
  const { data: years = [], isLoading, error } = useYears(id);
  const canEdit = useCanEdit(course?.userId);
  const create = useCreateNode("year", id);
  const update = useUpdateNode("year");
  const remove = useDeleteNode("year");

  return (
    <PageShell
      level="course"
      id={id}
      title={course ? `${course.course} · ${course.exam}` : courseError ? "Course not found" : "Loading..."}
      subtitle="Years in this course"
    >
      <ChildrenSection
        title="Years"
        noun="year"
        items={years.map((y) => ({
          id: y.id,
          href: course ? hierarchyHrefFromSlugs({ course: course.slug, year: y.slug }) : "/courses",
          title: y.label,
          subtitle: `Year ${y.number}`,
        }))}
        isLoading={isLoading}
        error={error}
        canEdit={canEdit}
        fields={fields}
        defaultValues={{ number: String((years.at(-1)?.number ?? 0) + 1) }}
        valuesFor={(yearId) => {
          const y = years.find((x) => x.id === yearId);
          return { number: String(y?.number ?? ""), label: y?.label ?? "" };
        }}
        onCreate={(v) => create.mutateAsync(toInput(v))}
        onUpdate={(yearId, v) => update.mutateAsync({ id: yearId, input: toInput(v) })}
        onDelete={(yearId) => remove.mutateAsync(yearId)}
        deleteWarning="This permanently deletes the year with its semesters, subjects, lessons, notes, formulas and uploaded files."
        empty={{ icon: CalendarRange, title: "No years yet", description: "Add the years of this course, for example Year 1 and Year 2." }}
      />
    </PageShell>
  );
}
