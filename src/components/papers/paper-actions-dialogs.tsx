"use client";

import React, { useRef, useState } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  FileCheck,
  Loader2,
  Upload,
  X,
} from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PaperRecord } from "@/lib/store";
import { deletePdfFromStorage, savePdfToStorage } from "@/lib/pdf-storage";
import {
  useDeletePaperMutation,
  useUpdatePaperByIdMutation,
} from "@/hooks/use-papers-query";
import { useCoursesQuery } from "@/hooks/use-courses-query";
import { useSubjectsQuery } from "@/hooks/use-subjects-query";

interface EditPaperDialogProps {
  paper: PaperRecord | null;
  onOpenChange: (open: boolean) => void;
  hideSubjectLink?: boolean;
}

function EditPaperForm({
  paper,
  onClose,
  hideSubjectLink,
}: {
  paper: PaperRecord;
  onClose: () => void;
  hideSubjectLink?: boolean;
}) {
  const queryClient = useQueryClient();
  const updatePaper = useUpdatePaperByIdMutation();
  const { data: courses = [] } = useCoursesQuery();
  const { data: allSubjects = [] } = useSubjectsQuery();

  const [title, setTitle] = useState(paper.title);
  const [examYear, setExamYear] = useState(paper.examYear);
  const [subject, setSubject] = useState(paper.subject);
  const [subjectId, setSubjectId] = useState(paper.subjectId || "");
  const [totalQuestions, setTotalQuestions] = useState(
    paper.totalQuestions > 0 ? String(paper.totalQuestions) : ""
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) return;
    setSelectedFile(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !examYear.trim() || !subject.trim()) return;
    setFormError(null);

    const parsedQuestions = totalQuestions.trim()
      ? Number(totalQuestions.trim())
      : 0;
    if (
      totalQuestions.trim() &&
      (!Number.isInteger(parsedQuestions) ||
        parsedQuestions < 1 ||
        parsedQuestions > 500)
    ) {
      setFormError("Total questions must be a whole number between 1 and 500.");
      return;
    }

    try {
      await updatePaper.mutateAsync({
        id: paper.id,
        data: {
          title: title.trim(),
          examYear: examYear.trim(),
          subject: subject.trim(),
          totalQuestions: parsedQuestions,
          ...(!hideSubjectLink
            ? { subjectId: subjectId || null }
            : {}),
        },
      });

      if (selectedFile) {
        setUploadingPdf(true);
        try {
          await savePdfToStorage(paper.id, selectedFile, selectedFile.name);
          const formData = new FormData();
          formData.append("file", selectedFile);
          const res = await fetch(`/api/v1/papers/${paper.id}/pdf`, {
            method: "POST",
            body: formData,
          });
          if (res.ok) {
            queryClient.invalidateQueries({ queryKey: ["papers"] });
            queryClient.invalidateQueries({ queryKey: ["papers", paper.id] });
          } else {
            toast.error("Saved changes, but PDF cloud sync failed");
          }
        } catch (err) {
          console.error("Failed to upload replacement PDF:", err);
          toast.error("Saved changes, but PDF upload failed");
        } finally {
          setUploadingPdf(false);
        }
      }

      toast.success(`Updated "${title.trim()}"`);
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Failed to update paper";
      setFormError(msg);
      toast.error(msg);
    }
  };

  const isPending = updatePaper.isPending || uploadingPdf;

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pt-2">
      {formError && (
        <div className="p-2.5 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-xs">
          {formError}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf"
        onChange={handleFileChange}
        className="hidden"
      />

      {selectedFile ? (
        <div className="border border-emerald-500/30 bg-emerald-500/10 rounded-lg p-3 flex items-center justify-between">
          <div className="flex items-center gap-2 overflow-hidden">
            <FileCheck className="w-5 h-5 text-emerald-500 shrink-0" />
            <div className="truncate">
              <p className="text-xs font-semibold text-foreground truncate">
                {selectedFile.name}
              </p>
              <p className="text-[10px] text-muted-foreground font-mono">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => setSelectedFile(null)}
            className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full border border-dashed border-border hover:border-primary/50 cursor-pointer rounded-lg p-3 text-center bg-muted/20 hover:bg-muted/30 transition-colors"
        >
          <div className="flex items-center justify-center gap-2 text-xs font-medium text-foreground">
            <Upload className="w-4 h-4 text-muted-foreground" />
            <span>
              {paper.pdfUrl ? "Replace Linked PDF (Optional)" : "Upload PDF (Optional)"}
            </span>
          </div>
        </button>
      )}

      <div>
        <label className="text-xs font-medium text-foreground mb-1 block">
          Paper Title
        </label>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="e.g. GATE CSE 2024 (Official Paper 1)"
          required
          minLength={2}
          maxLength={150}
          className="text-xs"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="text-xs font-medium text-foreground mb-1 block">
            Exam &amp; Year
          </label>
          <Input
            value={examYear}
            onChange={(e) => setExamYear(e.target.value)}
            placeholder="e.g. GATE 2024"
            required
            minLength={2}
            maxLength={50}
            className="text-xs"
          />
        </div>

        <div>
          <label className="text-xs font-medium text-foreground mb-1 block">
            Subject
          </label>
          <Input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="e.g. Computer Science"
            required
            minLength={2}
            maxLength={80}
            className="text-xs"
          />
        </div>
      </div>

      {!hideSubjectLink && allSubjects.length > 0 && (
        <div>
          <label className="text-xs font-medium text-foreground mb-1 block">
            Link to Course / Subject (Optional)
          </label>
          <select
            value={subjectId}
            onChange={(e) => {
              const id = e.target.value;
              setSubjectId(id);
              const matched = allSubjects.find((s) => s.id === id);
              if (matched) {
                setSubject(matched.name);
              }
            }}
            className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs text-foreground outline-none focus:border-primary"
          >
            <option value="">Standalone Paper (No Course Link)</option>
            {allSubjects.map((subj) => {
              const courseTitle =
                courses.find((c) => c.id === subj.courseId)?.title || "Course";
              return (
                <option key={subj.id} value={subj.id}>
                  {courseTitle} &rarr; {subj.name}
                </option>
              );
            })}
          </select>
        </div>
      )}

      <div>
        <label className="text-xs font-medium text-foreground mb-1 block">
          Total Questions (Optional)
        </label>
        <Input
          type="number"
          min={1}
          max={500}
          value={totalQuestions}
          onChange={(e) => setTotalQuestions(e.target.value)}
          placeholder="Optional (e.g. 65)"
          className="text-xs"
        />
      </div>

      <DialogFooter className="gap-2 pt-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={onClose}
          className="text-xs cursor-pointer"
        >
          Cancel
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="text-xs font-semibold cursor-pointer"
        >
          {isPending ? (
            <span className="flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {uploadingPdf ? "Uploading PDF..." : "Saving..."}
            </span>
          ) : (
            "Save Changes"
          )}
        </Button>
      </DialogFooter>
    </form>
  );
}

export function EditPaperDialog({
  paper,
  onOpenChange,
  hideSubjectLink = false,
}: EditPaperDialogProps) {
  return (
    <Dialog open={paper !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-card max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-foreground">
            Edit Question Paper
          </DialogTitle>
        </DialogHeader>
        {paper && (
          <EditPaperForm
            key={paper.id}
            paper={paper}
            onClose={() => onOpenChange(false)}
            hideSubjectLink={hideSubjectLink}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

interface DeletePaperDialogProps {
  paper: PaperRecord | null;
  onOpenChange: (open: boolean) => void;
}

export function DeletePaperDialog({
  paper,
  onOpenChange,
}: DeletePaperDialogProps) {
  const deleteMutation = useDeletePaperMutation();

  const handleConfirmDelete = async () => {
    if (!paper) return;
    const title = paper.title;
    try {
      await deleteMutation.mutateAsync(paper.id);
      await deletePdfFromStorage(paper.id).catch(() => {});
      onOpenChange(false);
      toast.success(`Paper "${title}" deleted`);
    } catch (err) {
      console.error("Failed to delete paper:", err);
      toast.error(
        err instanceof Error ? err.message : "Failed to delete paper"
      );
    }
  };

  return (
    <Dialog
      open={paper !== null}
      onOpenChange={(isOpen) => {
        if (!isOpen && !deleteMutation.isPending) onOpenChange(false);
      }}
    >
      <DialogContent className="sm:max-w-md bg-card">
        <DialogHeader>
          <DialogTitle className="text-base font-bold text-foreground">
            Delete Question Paper?
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground pt-1">
            Are you sure you want to delete{" "}
            <strong className="text-foreground">{paper?.title}</strong>? All
            questions, solution notes, and pinned formulas linked to this paper
            will be permanently removed.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter className="flex justify-end gap-2 pt-3">
          <Button
            variant="outline"
            size="xs"
            onClick={() => onOpenChange(false)}
            disabled={deleteMutation.isPending}
            className="cursor-pointer"
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            size="xs"
            onClick={handleConfirmDelete}
            disabled={deleteMutation.isPending}
            className="cursor-pointer"
          >
            {deleteMutation.isPending ? "Deleting..." : "Delete Paper"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
