"use client";

import React, { useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  GraduationCap,
  BookOpen,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  Award,
  Eye,
  User as UserIcon,
  Search,
} from "@/components/icons/animated-icons";
import { CourseRecord } from "@/lib/store";
import { useSession } from "@/lib/auth-client";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { CoursesGridSkeleton } from "@/components/common/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  useCoursesQuery,
  useCreateCourseMutation,
  useUpdateCourseByIdMutation,
  useDeleteCourseMutation,
} from "@/hooks/use-courses-query";
import { usePageTitle } from "@/hooks/use-page-title";
import { cn } from "@/lib/utils";

export default function CoursesPage() {
  usePageTitle("Courses & Exams");
  const { data: session } = useSession();
  const userAny = session?.user as Record<string, unknown> | undefined;
  const isAdmin = (userAny?.role as string) === "admin";
  const [watcherMode, setWatcherMode] = useState(true);
  const [selectedUserFilter, setSelectedUserFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | "course" | "exam">("all");

  const { data: courses = [], isLoading } = useCoursesQuery({
    watcherAll: isAdmin ? watcherMode : undefined,
  });

  const uniqueOwners = Array.from(
    new Map(
      courses
        .filter((c) => c.userId)
        .map((c) => [
          c.userId!,
          { id: c.userId!, label: c.userName || c.userEmail || c.userId! },
        ])
    ).values()
  );

  const visibleCourses = courses.filter((c) => {
    if (isAdmin && watcherMode && selectedUserFilter !== "all" && c.userId !== selectedUserFilter) {
      return false;
    }
    if (categoryFilter !== "all" && c.category !== categoryFilter) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      const matchesTitle = c.title.toLowerCase().includes(q);
      const matchesDesc = (c.description || "").toLowerCase().includes(q);
      const matchesOwner =
        (c.userName || "").toLowerCase().includes(q) ||
        (c.userEmail || "").toLowerCase().includes(q);
      const matchesNested = (c.nestedItems || []).some((item) =>
        item.title.toLowerCase().includes(q)
      );
      if (!matchesTitle && !matchesDesc && !matchesOwner && !matchesNested) {
        return false;
      }
    }
    return true;
  });
  const createCourse = useCreateCourseMutation();
  const updateCourse = useUpdateCourseByIdMutation();
  const deleteCourse = useDeleteCourseMutation();

  const [open, setOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseRecord | null>(null);
  const [courseToDelete, setCourseToDelete] = useState<CourseRecord | null>(null);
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
        toast.success(`Updated "${title.trim()}"`);
      } else {
        await createCourse.mutateAsync({
          title: title.trim(),
          category,
          description: description.trim(),
        });
        toast.success(`Created "${title.trim()}"`);
      }
      setTitle("");
      setDescription("");
      setEditingCourse(null);
      setOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save course";
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        title={[{ label: "Courses & Exams" }]}
        badge={isAdmin && watcherMode ? "Watcher Active" : `${visibleCourses.length}`}
      />

      <div className="flex-1 overflow-auto px-3 sm:px-4 py-4 sm:py-6 w-full space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Courses &amp; Exam Tracks
            </h1>
            <p className="text-xs text-muted-foreground">
              Organize subjects, notes, formulas, and exam papers under each course or exam.
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            {isAdmin && watcherMode && uniqueOwners.length > 0 && (
              <select
                value={selectedUserFilter}
                onChange={(e) => setSelectedUserFilter(e.target.value)}
                aria-label="Filter courses by student"
                className="h-8 rounded-lg border border-border bg-card px-2.5 text-xs text-foreground outline-none focus:border-primary"
              >
                <option value="all">All Students ({uniqueOwners.length})</option>
                {uniqueOwners.map((owner) => (
                  <option key={owner.id} value={owner.id}>
                    {owner.label}
                  </option>
                ))}
              </select>
            )}

            {isAdmin && (
              <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setWatcherMode(false)}
                  className={cn(
                    "px-2.5 py-1 text-xs rounded-md font-medium transition-all cursor-pointer",
                    !watcherMode
                      ? "bg-background text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  My Workspace
                </button>
                <button
                  type="button"
                  onClick={() => setWatcherMode(true)}
                  className={cn(
                    "px-2.5 py-1 text-xs rounded-md font-medium transition-all cursor-pointer flex items-center gap-1.5",
                    watcherMode
                      ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>All Students</span>
                </button>
              </div>
            )}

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
        </div>

        {/* Search & Category Filter Row */}
        {courses.length > 0 && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative w-full sm:w-72">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses, subjects, topics, or papers..."
                className="pl-8 h-9 text-xs bg-card"
              />
            </div>

            <div className="flex items-center gap-1 bg-muted/40 p-1 rounded-lg border border-border w-fit">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "course", label: "Courses" },
                  { id: "exam", label: "Exams" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={cn(
                    "px-3 py-1 text-xs rounded-md font-medium transition-all cursor-pointer",
                    categoryFilter === tab.id
                      ? "bg-background text-foreground shadow-xs font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}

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
        ) : visibleCourses.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matching courses or exams"
            description="Try clearing your search or switching category filters."
            action={
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearchQuery("");
                  setCategoryFilter("all");
                  setSelectedUserFilter("all");
                }}
                className="text-xs cursor-pointer"
              >
                Reset Filters
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleCourses.map((course) => (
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
                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono uppercase h-4 px-1.5"
                          >
                            {course.category}
                          </Badge>
                          {isAdmin && watcherMode && (course.userName || course.userEmail) && (
                            <Badge
                              variant="secondary"
                              className="text-[10px] h-4 px-1.5 gap-1 font-normal"
                              title={course.userEmail}
                            >
                              <UserIcon className="w-2.5 h-2.5 shrink-0" />
                              <span className="truncate max-w-[110px]">
                                {course.userName || course.userEmail}
                              </span>
                            </Badge>
                          )}
                        </div>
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
                        onClick={() => setCourseToDelete(course)}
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

                  {searchQuery.trim() && (course.nestedItems || []).length > 0 && (() => {
                    const q = searchQuery.trim().toLowerCase();
                    const matched = (course.nestedItems || [])
                      .filter((item) => item.title.toLowerCase().includes(q))
                      .slice(0, 4);
                    if (matched.length === 0) return null;
                    return (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {matched.map((item, idx) => (
                          <Link
                            key={`${item.href}-${idx}`}
                            href={item.href}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-primary/25 bg-primary/5 hover:bg-primary/10 text-[10px] text-foreground transition-colors max-w-full"
                          >
                            <span className="uppercase font-mono text-[9px] text-primary font-semibold shrink-0">
                              {item.type}
                            </span>
                            <span className="truncate">{item.title}</span>
                          </Link>
                        ))}
                      </div>
                    );
                  })()}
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

      {/* Delete Course Confirmation Dialog */}
      <Dialog
        open={courseToDelete !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !deleteCourse.isPending) setCourseToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Delete &ldquo;{courseToDelete?.title}&rdquo;?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              This will permanently delete this{" "}
              {courseToDelete?.category === "course" ? "course" : "exam"} along
              with all its subjects, unit/sub-topic notes, formulas, and linked
              question papers. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleteCourse.isPending}
              onClick={() => setCourseToDelete(null)}
              className="text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleteCourse.isPending}
              onClick={async () => {
                if (!courseToDelete) return;
                try {
                  await deleteCourse.mutateAsync(courseToDelete.id);
                  toast.success(`Deleted "${courseToDelete.title}"`);
                  setCourseToDelete(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : "Failed to delete course"
                  );
                }
              }}
              className="text-xs font-semibold cursor-pointer"
            >
              {deleteCourse.isPending ? "Deleting..." : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
