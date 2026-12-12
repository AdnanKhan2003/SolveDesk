"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  Award,
} from "lucide-react";
import { CourseRecord } from "@/lib/store";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { CoursesGridSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCoursesQuery,
  useCreateCourseMutation,
  useUpdateCourseByIdMutation,
  useDeleteCourseMutation,
} from "@/hooks/use-courses-query";
import { cn } from "@/lib/utils";

export default function CoursesPage() {
  const { data: courses = [], isLoading } = useCoursesQuery();
  const createCourse = useCreateCourseMutation();
  const updateCourse = useUpdateCourseByIdMutation();
  const deleteCourse = useDeleteCourseMutation();

  const [open, setOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRecord | null>(null);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<"course" | "exam">("exam");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingCourse(null);
    setTitle("");
    setCategory("exam");
    setDescription("");
    setFormError(null);
    setOpen(true);
  };

  const openEditModal = (course: CourseRecord) => {
    setEditingCourse(course);
    setTitle(course.title);
    setCategory(course.category);
    setDescription(course.description || "");
    setFormError(null);
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setFormError(null);
    try {
      if (editingCourse) {
        await updateCourse.mutateAsync({
          id: editingCourse.id,
          data: {
            title: title.trim(),
            category,
            description: description.trim(),
          },
        });
      } else {
        await createCourse.mutateAsync({
          title: title.trim(),
          category,
          description: description.trim(),
        });
      }
      setTitle("");
      setDescription("");
      setEditingCourse(null);
      setOpen(false);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save course"
      );
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Courses & Exams" },
        ]}
        badge={`${courses.length}`}
      />

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Courses &amp; Exam Tracks
            </h1>
            <p className="text-xs text-muted-foreground">
              Organize subjects, notes, formulas, and exam papers under each course or exam.
            </p>
          </div>
          <Button
            size="xs"
            onClick={openCreateModal}
            className="gap-1.5 text-xs font-semibold h-8 px-3 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Add Course / Exam</span>
            <span className="sm:hidden">Add</span>
          </Button>
        </div>
        {isLoading ? (
          <CoursesGridSkeleton />
        ) : courses.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No Courses or Exams Yet"
            description="Create a course (e.g. B.Tech CSE) or competitive exam (e.g. MHT-CET, GATE 2026) to organize subjects, notes, formulas, and exam papers."
            action={
              <Button
                size="sm"
                onClick={() => setOpen(true)}
                className="gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create First Course / Exam
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {courses.map((course) => (
              <div
                key={course.id}
                className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                        {course.category === "course" ? (
                          <GraduationCap className="w-4 h-4 text-primary" />
                        ) : (
                          <Award className="w-4 h-4 text-amber-500" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/courses/${course.id}`}
                          className="text-sm font-bold text-foreground group-hover:text-primary transition-colors block truncate"
                        >
                          {course.title}
                        </Link>
                        <Badge
                          variant="outline"
                          className="text-[10px] font-mono uppercase mt-0.5 h-4 px-1.5"
                        >
                          {course.category}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => openEditModal(course)}
                        className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                        title="Edit course"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => deleteCourse.mutate(course.id)}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        title="Delete course"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  {course.description && (
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                      {course.description}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border/60">
                  <span className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    <strong className="text-foreground">
                      {course.subjectCount ?? 0}
                    </strong>{" "}
                    Subjects
                  </span>

                  <Link href={`/courses/${course.id}`}>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-xs font-semibold gap-1 group-hover:text-primary cursor-pointer"
                    >
                      <span>Open Subjects</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Course Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingCourse ? "Edit Course or Exam" : "Add Course or Exam"}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {formError && (
              <div className="p-2.5 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {formError}
              </div>
            )}
            <div>
              <label className="text-xs font-medium block mb-1">Title</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. B.Tech CSE, MHT-CET 2026, GATE CS"
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium block mb-1.5">Type</label>
              <div className="grid grid-cols-2 gap-2">
                {(["exam", "course"] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={cn(
                      "py-2 px-3 rounded-lg border text-xs font-semibold capitalize transition-all cursor-pointer",
                      category === cat
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-muted/30 border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {cat === "exam" ? "Competitive Exam" : "Degree / Course"}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-xs font-medium block mb-1">
                Description (Optional)
              </label>
              <Input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Semester 5 core subjects & PYQ prep"
                className="text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createCourse.isPending || updateCourse.isPending}
                className="text-xs font-semibold"
              >
                {createCourse.isPending || updateCourse.isPending
                  ? "Saving..."
                  : editingCourse
                  ? "Save Changes"
                  : "Create"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
