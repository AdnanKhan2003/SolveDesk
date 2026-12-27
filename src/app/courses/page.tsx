"use client";

import React from "react";
import { GraduationCap } from "lucide-react";
import { ChildrenSection } from "@/components/hierarchy/children-section";
import { PageShell } from "@/components/hierarchy/page-shell";
import { useCourses, useCreateNode, useDeleteNode, useUpdateNode } from "@/hooks/use-hierarchy";

const fields = [
  { name: "course", label: "Course", placeholder: "e.g. B.Tech", required: true, maxLength: 120 },
  { name: "exam", label: "Exam", placeholder: "e.g. CET", required: true, maxLength: 120 },
];

export default function CoursesPage() {
  const { data: courses = [], isLoading, error } = useCourses();
  const create = useCreateNode("course");
  const update = useUpdateNode("course");
  const remove = useDeleteNode("course");

  return (
    <PageShell title="Courses" subtitle="Each course and exam holds its years, semesters, subjects and lessons.">
      <ChildrenSection
        title="Your courses"
        noun="course"
        items={courses.map((c) => ({
          id: c.id,
          href: `/courses/${c.slug}`,
          title: `${c.course} · ${c.exam}`,
        }))}
        isLoading={isLoading}
        error={error}
        canEdit
        fields={fields}
        valuesFor={(id) => {
          const c = courses.find((x) => x.id === id);
          return { course: c?.course ?? "", exam: c?.exam ?? "" };
        }}
        onCreate={(v) => create.mutateAsync({ course: v.course, exam: v.exam })}
        onUpdate={(id, v) => update.mutateAsync({ id, input: { course: v.course, exam: v.exam } })}
        onDelete={(id) => remove.mutateAsync(id)}
        deleteWarning="This permanently deletes the course with all its years, semesters, subjects, lessons, notes, formulas and uploaded files."
        empty={{
          icon: GraduationCap,
          title: "No courses yet",
          description: "Start by adding your course and exam, for example B.Tech · CET.",
        }}
      />
    </PageShell>
  );
}
