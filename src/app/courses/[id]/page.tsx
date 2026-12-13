"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Download, FileCode2, FileJson, FileType } from "lucide-react";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import {
  exportCourseBackup,
  ExportFormula,
  ExportTopicNote,
} from "@/lib/export-backup";
import { exportCourseToDocx } from "@/lib/export-word";
import { exportCourseToPdf } from "@/lib/export-pdf";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  BookOpen,
  FileText,
  Sigma,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
} from "@/components/icons/animated-icons";
import { SubjectRecord } from "@/lib/store";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { CourseSubjectsGridSkeleton } from "@/components/common/skeletons";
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
import { useCourseQuery } from "@/hooks/use-courses-query";
import { useSession } from "@/lib/auth-client";
import { usePageTitle } from "@/hooks/use-page-title";
import {
  useSubjectsQuery,
  useCreateSubjectMutation,
  useUpdateSubjectByIdMutation,
  useDeleteSubjectMutation,
} from "@/hooks/use-subjects-query";

export default function CourseSubjectsPage() {
  const params = useParams<{ id: string }>();
  const courseId = params?.id || "";

  const { data: session } = useSession();
  const isAdmin =
    ((session?.user as Record<string, unknown> | undefined)?.role as string) ===
    "admin";
  const { data: course } = useCourseQuery(courseId);
  usePageTitle(course?.title || "Course Subjects");
  const { data: subjects = [], isLoading } = useSubjectsQuery(courseId);
  const createSubject = useCreateSubjectMutation();
  const updateSubject = useUpdateSubjectByIdMutation();
  const deleteSubject = useDeleteSubjectMutation();

  const [open, setOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectRecord | null>(null);
  const [subjectToDelete, setSubjectToDelete] = useState<SubjectRecord | null>(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [isExporting, setIsExporting] = useState(false);

  const handleExportCourse = async (format: "md" | "json" | "pdf" | "docx") => {
    if (!course) return;
    setIsExporting(true);
    try {
      const exportedSubjects = await Promise.all(
        subjects.map(async (subj) => {
          const [notesRes, formulasRes] = await Promise.all([
            apiClient.get<unknown, ApiResponseEnvelope<ExportTopicNote[]>>(
              `/subjects/${subj.id}/notes`
            ),
            apiClient.get<unknown, ApiResponseEnvelope<ExportFormula[]>>(
              `/formulas?subjectId=${encodeURIComponent(subj.id)}`
            ),
          ]);
          return {
            subjectName: subj.name,
            subjectCode: subj.code,
            courseTitle: course.title,
            notesMarkdown: subj.notesMarkdown || "",
            lmrMarkdown: subj.lmrMarkdown || "",
            topicNotes: notesRes.data || [],
            formulas: formulasRes.data || [],
          };
        })
      );

      const payload = {
        courseTitle: course.title,
        category: course.category,
        description: course.description,
        subjects: exportedSubjects,
      };

      const filename =
        format === "pdf"
          ? await exportCourseToPdf(payload)
          : format === "docx"
          ? await exportCourseToDocx(payload)
          : exportCourseBackup(payload, format);
      toast.success(`Exported ${filename}`);
    } catch (err) {
      console.error("Course export failed:", err);
      toast.error("Failed to export course backup");
    } finally {
      setIsExporting(false);
    }
  };

  const openCreateModal = () => {
    setEditingSubject(null);
    setName("");
    setCode("");
    setFormError(null);
    setOpen(true);
  };

  const openEditModal = (subj: SubjectRecord) => {
    setEditingSubject(subj);
    setName(subj.name);
    setCode(subj.code || "");
    setFormError(null);
    setOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !courseId) return;
    setFormError(null);
    try {
      if (editingSubject) {
        await updateSubject.mutateAsync({
          id: editingSubject.id,
          data: { name: name.trim(), code: code.trim() },
        });
        toast.success(`Updated "${name.trim()}"`);
      } else {
        await createSubject.mutateAsync({
          courseId,
          name: name.trim(),
          code: code.trim(),
        });
        toast.success(`Added subject "${name.trim()}"`);
      }
      setName("");
      setCode("");
      setEditingSubject(null);
      setOpen(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to save subject";
      setFormError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        title={[
          { label: "Courses", href: "/courses" },
          { label: course?.title || "Subjects" },
        ]}
        badge={course?.category?.toUpperCase()}
      />

      <div className="flex-1 overflow-auto px-3 sm:px-4 py-4 sm:py-6 w-full space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight truncate">
                {course?.title || "Subjects"}
              </h1>
              {isAdmin && (course?.userName || course?.userEmail) && (
                <Badge variant="secondary" className="text-[10px] font-mono h-5 px-2">
                  Owner: {course.userName || course.userEmail}
                </Badge>
              )}
            </div>
            <p className="text-xs text-muted-foreground truncate">
              {course?.description || "Select a subject to open Notes, LMR, Formulas, and Exam Preparation."}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {subjects.length > 0 && course && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      size="xs"
                      variant="outline"
                      disabled={isExporting}
                      className="gap-1.5 text-xs h-8 px-2.5 cursor-pointer"
                    />
                  }
                >
                  {isExporting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isExporting ? "Exporting..." : "Export"}
                  </span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem
                    className="cursor-pointer text-xs"
                    onClick={() => handleExportCourse("pdf")}
                  >
                    <FileText className="w-3.5 h-3.5 text-rose-500" />
                    <span>PDF Document (.pdf)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer text-xs"
                    onClick={() => handleExportCourse("docx")}
                  >
                    <FileType className="w-3.5 h-3.5 text-blue-500" />
                    <span>Word Document (.docx)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer text-xs"
                    onClick={() => handleExportCourse("md")}
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Markdown (.md)</span>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="cursor-pointer text-xs"
                    onClick={() => handleExportCourse("json")}
                  >
                    <FileJson className="w-3.5 h-3.5" />
                    <span>JSON Backup (.json)</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button
              size="xs"
              onClick={openCreateModal}
              className="gap-1.5 text-xs font-semibold h-8 px-3 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Subject</span>
              <span className="sm:hidden">Add</span>
            </Button>
          </div>
        </div>
        {isLoading ? (
          <CourseSubjectsGridSkeleton />
        ) : subjects.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No Subjects Added Yet"
            description="Add subjects (e.g. Operating Systems, DBMS, Physics) to organize notes, last-minute sheets, formulas, and exam preparation papers."
            action={
              <Button
                size="sm"
                onClick={() => setOpen(true)}
                className="gap-1.5 text-xs font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add First Subject
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {subjects.map((subj) => (
              <div
                key={subj.id}
                className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between gap-4 group"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                        <BookOpen className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/subjects/${subj.id}`}
                          className="text-sm font-bold text-foreground group-hover:text-primary transition-colors block truncate"
                        >
                          {subj.name}
                        </Link>
                        {subj.code && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono mt-0.5 h-4 px-1.5"
                          >
                            {subj.code}
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => openEditModal(subj)}
                        className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                        title="Edit subject"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={() => setSubjectToDelete(subj)}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                        title="Delete subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <FileText className="w-3 h-3 text-primary" />
                      {subj.paperCount ?? 0} Papers
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Sigma className="w-3 h-3 text-purple-500" />
                      {subj.formulaCount ?? 0} Formulas
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-border/60">
                  <span className="text-[11px] text-muted-foreground">
                    Notes • LMR • Exam Prep
                  </span>
                  <Link href={`/subjects/${subj.id}`}>
                    <Button
                      variant="ghost"
                      size="xs"
                      className="text-xs font-semibold gap-1 group-hover:text-primary cursor-pointer"
                    >
                      <span>Open Hub</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Subject Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingSubject
                ? "Edit Subject"
                : `Add Subject to ${course?.title || "Course"}`}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4 pt-2">
            {formError && (
              <div className="p-2.5 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
                {formError}
              </div>
            )}
            <div>
              <label className="text-xs font-medium block mb-1">
                Subject Name
              </label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Operating Systems, Engineering Mathematics"
                required
                className="text-xs"
              />
            </div>

            <div>
              <label className="text-xs font-medium block mb-1">
                Subject Code (Optional)
              </label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="e.g. CS301"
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
                disabled={createSubject.isPending || updateSubject.isPending}
                className="text-xs font-semibold"
              >
                {createSubject.isPending || updateSubject.isPending
                  ? "Saving..."
                  : editingSubject
                  ? "Save Changes"
                  : "Add Subject"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Subject Confirmation Dialog */}
      <Dialog
        open={subjectToDelete !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen && !deleteSubject.isPending) setSubjectToDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Delete &ldquo;{subjectToDelete?.name}&rdquo;?
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed">
              This will permanently delete this subject along with all its
              units, sub-topic notes, last-minute revision notes, formulas, and
              linked question papers. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={deleteSubject.isPending}
              onClick={() => setSubjectToDelete(null)}
              className="text-xs cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              disabled={deleteSubject.isPending}
              onClick={async () => {
                if (!subjectToDelete) return;
                try {
                  await deleteSubject.mutateAsync(subjectToDelete.id);
                  toast.success(`Deleted "${subjectToDelete.name}"`);
                  setSubjectToDelete(null);
                } catch (err) {
                  toast.error(
                    err instanceof Error ? err.message : "Failed to delete subject"
                  );
                }
              }}
              className="text-xs font-semibold cursor-pointer"
            >
              {deleteSubject.isPending ? "Deleting..." : "Delete Permanently"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
