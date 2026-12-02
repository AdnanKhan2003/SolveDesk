"use client";

import React from "react";
import { ListChecks } from "lucide-react";
import { ChildrenSection } from "@/components/hierarchy/children-section";
import { moveId } from "@/components/hierarchy/node-list";
import { LessonStatusSelect } from "@/components/hierarchy/lesson-status-select";
import {
  useCreateNode,
  useDeleteNode,
  useLessons,
  useReorder,
  useUpdateNode,
} from "@/hooks/use-hierarchy";

const fields = [{ name: "title", label: "Lesson title", placeholder: "e.g. Process scheduling", required: true, maxLength: 200 }];

export function LessonsTab({ subjectId, canEdit }: { subjectId: string; canEdit: boolean }) {
  const { data: lessons = [], isLoading, error } = useLessons(subjectId);
  const create = useCreateNode("lesson", subjectId);
  const update = useUpdateNode("lesson");
  const remove = useDeleteNode("lesson");
  const reorder = useReorder("lesson");

  const done = lessons.filter((l) => l.status === "done").length;

  return (
    <ChildrenSection
      title={lessons.length ? `Lessons · ${done}/${lessons.length} done` : "Lessons"}
      noun="lesson"
      items={lessons.map((l, i) => ({
        id: l.id,
        href: `/lessons/${l.id}`,
        title: `${i + 1}. ${l.title}`,
        meta: (
          <LessonStatusSelect
            value={l.status}
            disabled={!canEdit}
            onChange={(status) => update.mutate({ id: l.id, input: { status } })}
          />
        ),
      }))}
      isLoading={isLoading}
      error={error}
      canEdit={canEdit}
      fields={fields}
      valuesFor={(id) => ({ title: lessons.find((l) => l.id === id)?.title ?? "" })}
      onCreate={(v) => create.mutateAsync({ title: v.title })}
      onUpdate={(id, v) => update.mutateAsync({ id, input: { title: v.title } })}
      onDelete={(id) => remove.mutateAsync(id)}
      onMove={(id, dir) => reorder.mutate(moveId(lessons.map((l) => l.id), id, dir))}
      moving={reorder.isPending}
      moveError={reorder.error}
      deleteWarning="This permanently deletes the lesson with its notes, formulas and snipped images."
      empty={{ icon: ListChecks, title: "No lessons yet", description: "Break this subject into lessons to take notes and track progress." }}
    />
  );
}
