"use client";

import React, { useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, FilePlus, FolderPlus, ListChecks, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmDialog } from "@/components/hierarchy/confirm-dialog";
import { FormDialog, type FormField, type FormValues } from "@/components/hierarchy/form-dialog";
import { LessonStatusSelect } from "@/components/hierarchy/lesson-status-select";
import { moveId, NodeList } from "@/components/hierarchy/node-list";
import { ResourceDialog } from "@/components/hierarchy/resource-dialog";
import {
  errorMessage,
  useCreateNode,
  useDeleteNode,
  useLessons,
  usePath,
  useReorder,
  useUnits,
  useUpdateLessonStatus,
  useUpdateNode,
} from "@/hooks/use-hierarchy";
import { hierarchyHref } from "@/lib/hierarchy-routes";
import type { Lesson, Unit } from "@/lib/api-types";
import { changedLessonOrder, groupLessons, type LessonGroup } from "./lesson-groups";

const lessonFields: FormField[] = [
  { name: "title", label: "Lesson title", placeholder: "e.g. Process scheduling", required: true, maxLength: 200 },
];
const unitFields: FormField[] = [
  { name: "title", label: "Unit title", placeholder: "e.g. Unit 1: Introduction", required: true, maxLength: 160 },
];

const NO_UNIT = "none";

type OpenDialog =
  | { kind: "add-unit" }
  | { kind: "edit-unit" | "delete-unit" | "add-pdf"; id: string }
  | { kind: "add-lesson"; unitId: string }
  | { kind: "edit-lesson" | "delete-lesson"; id: string };

const byIds = <T extends { id: string }>(rows: T[], ids: string[]) =>
  ids.flatMap((id) => rows.find((r) => r.id === id) ?? []);

const doneCount = (lessons: Lesson[]) => `${lessons.filter((l) => l.status === "done").length}/${lessons.length} done`;

export function LessonsTab({ subjectId, canEdit }: { subjectId: string; canEdit: boolean }) {
  const lessonsQuery = useLessons(subjectId);
  const unitsQuery = useUnits(subjectId);
  const { data: path = [] } = usePath("subject", subjectId);
  const createLesson = useCreateNode<Lesson>("lesson", subjectId);
  const updateLesson = useUpdateNode("lesson");
  const updateLessonStatus = useUpdateLessonStatus();
  const removeLesson = useDeleteNode("lesson");
  const lessonOrder = useReorder("lesson");
  const createUnit = useCreateNode<Unit>("unit", subjectId);
  const updateUnit = useUpdateNode("unit");
  const removeUnit = useDeleteNode("unit");
  const unitOrder = useReorder("unit");

  const [dialog, setDialog] = useState<OpenDialog | null>(null);
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());

  if (!lessonsQuery.data || !unitsQuery.data) {
    const error = lessonsQuery.error ?? unitsQuery.error;
    return (
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-foreground">Lessons</h2>
        {error ? (
          <p className="text-xs text-destructive">{errorMessage(error, "Could not load lessons")}</p>
        ) : (
          <div className="space-y-2">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        )}
      </section>
    );
  }

  const lessons = lessonsQuery.data;
  const units = unitsQuery.data;
  const groups = groupLessons(units, lessons);
  const numbers = new Map(groups.flatMap((g) => g.lessons).map((l, i) => [l.id, i + 1]));
  // a move made from a list that is still refetching would send an outdated order
  const moving =
    lessonOrder.isPending || unitOrder.isPending || lessonsQuery.isFetching || unitsQuery.isFetching;
  const moveError = unitOrder.error ?? lessonOrder.error;

  const dialogId = dialog && "id" in dialog ? dialog.id : "";
  const dialogLesson = lessons.find((l) => l.id === dialogId);
  const dialogUnit = units.find((u) => u.id === dialogId);
  // a slow submit that ends after another dialog was opened must not close that one
  const onOpenChange = (open: boolean) => {
    if (!open) setDialog((current) => (current === dialog ? null : current));
  };

  // Search and exports list lessons by position alone, so positions follow the order on screen.
  // Not awaited: the change before it is already saved, and a failure here shows as moveError.
  const syncLessonOrder = (nextUnits: Unit[], nextLessons: Lesson[]) => {
    const ids = changedLessonOrder(nextUnits, nextLessons);
    if (ids) lessonOrder.mutate(ids);
  };

  const addLesson = async (v: FormValues) => {
    const created = await createLesson.mutateAsync({ title: v.title, ...(v.unitId ? { unitId: v.unitId } : {}) });
    syncLessonOrder(units, [...lessons, created]);
  };

  const editLesson = async (lesson: Lesson, v: FormValues) => {
    const unitId = v.unitId || null;
    const changesUnit = unitId !== lesson.unitId;
    await updateLesson.mutateAsync({ id: lesson.id, input: { title: v.title, ...(changesUnit ? { unitId } : {}) } });
    // a lesson that changes unit goes to the end of its new group
    if (changesUnit) syncLessonOrder(units, [...lessons.filter((l) => l.id !== lesson.id), { ...lesson, unitId }]);
  };

  const moveLesson = (group: LessonGroup, id: string, direction: -1 | 1) => {
    const moved = byIds(group.lessons, moveId(group.lessons.map((l) => l.id), id, direction));
    lessonOrder.mutate(groups.flatMap((g) => (g === group ? moved : g.lessons)).map((l) => l.id));
  };

  const moveUnit = async (id: string, direction: -1 | 1) => {
    const ids = moveId(units.map((u) => u.id), id, direction);
    try {
      await unitOrder.mutateAsync(ids);
    } catch {
      return; // shown as moveError
    }
    syncLessonOrder(byIds(units, ids), lessons);
  };

  const deleteUnit = async (id: string) => {
    await removeUnit.mutateAsync(id);
    syncLessonOrder(units.filter((u) => u.id !== id), lessons);
  };

  const toggle = (id: string) =>
    setCollapsed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const fields: FormField[] = units.length
    ? [
        ...lessonFields,
        {
          name: "unitId",
          label: "Unit",
          type: "select",
          options: [{ value: "", label: "No unit" }, ...units.map((u) => ({ value: u.id, label: u.title }))],
        },
      ]
    : lessonFields;

  const addButtons = canEdit ? (
    <div className="flex items-center gap-2">
      <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setDialog({ kind: "add-unit" })}>
        <FolderPlus className="w-3.5 h-3.5" />
        Add unit
      </Button>
      <Button size="sm" className="gap-1.5" onClick={() => setDialog({ kind: "add-lesson", unitId: "" })}>
        <Plus className="w-3.5 h-3.5" />
        Add lesson
      </Button>
    </div>
  ) : null;

  const lessonList = (group: LessonGroup) => {
    const lessonPath = group.unit
      ? [...path, { level: "unit" as const, slug: group.unit.slug }]
      : path;
    return (
      <NodeList
        items={group.lessons.map((l) => ({
          id: l.id,
          href: hierarchyHref([...lessonPath, { level: "lesson" as const, slug: l.slug }]),
          title: `${numbers.get(l.id)}. ${l.title}`,
          meta: (
            <LessonStatusSelect
              value={l.status}
              disabled={!canEdit}
              onChange={(status) => updateLessonStatus.mutate({ id: l.id, status, subjectId })}
            />
          ),
        }))}
        onEdit={canEdit ? (id) => setDialog({ kind: "edit-lesson", id }) : undefined}
        editTitle={units.length ? "Rename or change unit" : undefined}
        onDelete={canEdit ? (id) => setDialog({ kind: "delete-lesson", id }) : undefined}
        onMove={canEdit ? (id, direction) => moveLesson(group, id, direction) : undefined}
        moving={moving}
        empty={{
          icon: ListChecks,
          title: "No lessons yet",
          description: "Break this subject into lessons to take notes and track progress.",
          action: addButtons,
        }}
      />
    );
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground">
          {lessons.length ? `Lessons · ${doneCount(lessons)}` : "Lessons"}
        </h2>
        {(lessons.length > 0 || units.length > 0) && addButtons}
      </div>

      {!!moveError && <p className="text-xs text-destructive">{errorMessage(moveError, "Could not change the order")}</p>}

      {units.length === 0
        ? lessonList({ unit: null, lessons })
        : groups.map((group) => {
            const { unit } = group;
            const key = unit?.id ?? NO_UNIT;
            const open = !collapsed.has(key);
            const index = unit ? units.indexOf(unit) : -1;
            const Chevron = open ? ChevronDown : ChevronRight;
            return (
              <div key={key} className="space-y-2 pt-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="flex-1 min-w-40">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => toggle(key)}
                      className="flex w-full items-start gap-1.5 text-left cursor-pointer"
                    >
                      <Chevron className="w-4 h-4 mt-0.5 shrink-0 text-muted-foreground" />
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground wrap-break-word">
                          {unit?.title ?? "No unit"}
                        </span>
                        <span className="block text-[11px] font-normal text-muted-foreground">
                          {group.lessons.length === 0
                            ? "No lessons"
                            : `${group.lessons.length} ${group.lessons.length === 1 ? "lesson" : "lessons"} · ${doneCount(group.lessons)}`}
                        </span>
                      </span>
                    </button>
                  </h3>

                  {canEdit && unit && (
                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Add lesson in this unit"
                        onClick={() => setDialog({ kind: "add-lesson", unitId: unit.id })}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="xs"
                        title="Add a PDF for this unit"
                        onClick={() => setDialog({ kind: "add-pdf", id: unit.id })}
                      >
                        <FilePlus className="w-3.5 h-3.5" />
                        Add PDF
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Move unit up"
                        disabled={moving || index === 0}
                        onClick={() => void moveUnit(unit.id, -1)}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Move unit down"
                        disabled={moving || index === units.length - 1}
                        onClick={() => void moveUnit(unit.id, 1)}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Rename unit"
                        onClick={() => setDialog({ kind: "edit-unit", id: unit.id })}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        title="Delete unit"
                        className="hover:text-destructive"
                        onClick={() => setDialog({ kind: "delete-unit", id: unit.id })}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
                {open && group.lessons.length > 0 && lessonList(group)}
              </div>
            );
          })}

      <FormDialog
        open={dialog?.kind === "add-lesson"}
        onOpenChange={onOpenChange}
        title="Add lesson"
        submitLabel="Create"
        fields={fields}
        initialValues={{ unitId: dialog?.kind === "add-lesson" ? dialog.unitId : "" }}
        onSubmit={addLesson}
      />
      <FormDialog
        key={dialog?.kind === "edit-lesson" ? dialogId : "no-lesson"}
        open={dialog?.kind === "edit-lesson"}
        onOpenChange={onOpenChange}
        title="Edit lesson"
        submitLabel="Save"
        fields={fields}
        initialValues={dialogLesson && { title: dialogLesson.title, unitId: dialogLesson.unitId ?? "" }}
        onSubmit={async (v) => dialogLesson && editLesson(dialogLesson, v)}
      />
      <ConfirmDialog
        open={dialog?.kind === "delete-lesson"}
        onOpenChange={onOpenChange}
        title={`Delete ${dialogLesson?.title ?? "lesson"}?`}
        description="This permanently deletes the lesson with its notes, formulas and snipped images."
        onConfirm={() => removeLesson.mutateAsync(dialogId)}
      />

      <FormDialog
        open={dialog?.kind === "add-unit"}
        onOpenChange={onOpenChange}
        title="Add unit"
        submitLabel="Create"
        fields={unitFields}
        onSubmit={(v) => createUnit.mutateAsync({ title: v.title })}
      />
      <FormDialog
        key={dialog?.kind === "edit-unit" ? dialogId : "no-unit"}
        open={dialog?.kind === "edit-unit"}
        onOpenChange={onOpenChange}
        title="Rename unit"
        submitLabel="Save"
        fields={unitFields}
        initialValues={dialogUnit && { title: dialogUnit.title }}
        onSubmit={(v) => updateUnit.mutateAsync({ id: dialogId, input: { title: v.title } })}
      />
      <ConfirmDialog
        open={dialog?.kind === "delete-unit"}
        onOpenChange={onOpenChange}
        title={`Delete ${dialogUnit?.title ?? "unit"}?`}
        description={'Lessons and PDFs are kept. Lessons in this unit move to "No unit". PDFs linked only to this unit become "Not linked".'}
        onConfirm={() => deleteUnit(dialogId)}
      />
      <ResourceDialog
        key={dialog?.kind === "add-pdf" ? `pdf-${dialogId}` : "no-pdf"}
        open={dialog?.kind === "add-pdf"}
        onOpenChange={onOpenChange}
        home={{ scope: "subject", id: subjectId }}
        defaultTarget={dialog?.kind === "add-pdf" ? { scope: "unit", scopeId: dialogId } : undefined}
      />
    </section>
  );
}
