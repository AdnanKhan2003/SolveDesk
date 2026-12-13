"use client";

import React, { useState, useRef } from "react";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Upload, AlertCircle, FileCheck, X, Loader2 } from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useQueryClient } from "@tanstack/react-query";
import { createPaperSchema, CreatePaperInput } from "@/lib/validations/paper";
import { PaperRecord } from "@/lib/store";
import { savePdfToStorage } from "@/lib/pdf-storage";
import { useCreatePaperMutation } from "@/hooks/use-papers-query";
import { useCoursesQuery } from "@/hooks/use-courses-query";
import { useSubjectsQuery } from "@/hooks/use-subjects-query";

interface AddPaperModalProps {
  onPaperAdded?: (paper: PaperRecord) => void;
  defaultSubjectId?: string;
  defaultSubjectName?: string;
}

export function AddPaperModal({
  onPaperAdded,
  defaultSubjectId,
  defaultSubjectName,
}: AddPaperModalProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createPaperMutation = useCreatePaperMutation();
  const { data: courses = [] } = useCoursesQuery();
  const { data: allSubjects = [] } = useSubjectsQuery();

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreatePaperInput>({
    resolver: zodResolver(createPaperSchema),
    defaultValues: {
      title: "",
      examYear: "",
      subject: defaultSubjectName || "",
      subjectId: defaultSubjectId || undefined,
      totalQuestions: undefined,
      pdfUrl: "",
    },
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.name.toLowerCase().endsWith(".pdf")) return;

    setSelectedFile(file);
    const cleanName = file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
    setValue("title", cleanName, { shouldValidate: true });
  };

  const onSubmit = async (data: CreatePaperInput) => {
    try {
      const created = await createPaperMutation.mutateAsync({
        ...data,
        subjectId: defaultSubjectId || data.subjectId,
        totalQuestions:
          typeof data.totalQuestions === "number" && !Number.isNaN(data.totalQuestions)
            ? data.totalQuestions
            : undefined,
      });

      if (created) {
        if (selectedFile) {
          setUploadingPdf(true);
          try {
            await savePdfToStorage(created.id, selectedFile, selectedFile.name);
            const formData = new FormData();
            formData.append("file", selectedFile);
            const res = await fetch(`/api/v1/papers/${created.id}/pdf`, {
              method: "POST",
              body: formData,
            });
            if (res.ok) {
              queryClient.invalidateQueries({ queryKey: ["papers"] });
            }
          } catch (err) {
            console.error("Failed to upload/save PDF:", err);
            toast.error("Failed to upload PDF");
          } finally {
            setUploadingPdf(false);
          }
        }

        toast.success(`Paper "${created.title}" added`);
        onPaperAdded?.(created);
        reset();
        setSelectedFile(null);
        setOpen(false);
      }
    } catch (err) {
      console.error("Failed to create paper:", err);
      toast.error("Failed to create paper");
    }
  };

  const isPending = isSubmitting || createPaperMutation.isPending || uploadingPdf;

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="gap-1.5 sm:gap-2 text-xs font-semibold h-7 sm:h-8 px-2.5 sm:px-3"
      >
        <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
        <span className="hidden sm:inline">Add Question Paper</span>
        <span className="sm:hidden">Add Paper</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Add Question Paper
            </DialogTitle>
          </DialogHeader>

          {createPaperMutation.isError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-md flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {createPaperMutation.error?.message ||
                  "Failed to add question paper"}
              </span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
            {/* File Dropzone */}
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
                  className="h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-3.5 h-3.5" />
                </Button>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-border hover:border-primary/50 cursor-pointer rounded-lg p-4 text-center bg-muted/20 hover:bg-muted/30 transition-colors"
              >
                <Upload className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
                <p className="text-xs font-medium text-foreground">
                  Select or Drop PYQ PDF File
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Click to browse from your computer (.pdf)
                </p>
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-foreground mb-1 block">
                Paper Title
              </label>
              <Input
                placeholder="e.g. GATE CSE 2024 (Official Paper 1)"
                {...register("title")}
                className="text-xs"
              />
              {errors.title && (
                <p className="text-[11px] text-destructive mt-1">
                  {errors.title.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-foreground mb-1 block">
                  Exam & Year
                </label>
                <Input
                  placeholder="e.g. GATE 2024"
                  {...register("examYear")}
                  className="text-xs"
                />
                {errors.examYear && (
                  <p className="text-[11px] text-destructive mt-1">
                    {errors.examYear.message}
                  </p>
                )}
              </div>

              <div>
                <label className="text-xs font-medium text-foreground mb-1 block">
                  Subject
                </label>
                <Input
                  placeholder="e.g. Computer Science"
                  {...register("subject")}
                  className="text-xs"
                />
                {errors.subject && (
                  <p className="text-[11px] text-destructive mt-1">
                    {errors.subject.message}
                  </p>
                )}
              </div>
            </div>

            {!defaultSubjectId && allSubjects.length > 0 && (
              <div>
                <label className="text-xs font-medium text-foreground mb-1 block">
                  Link to Course / Subject (Optional)
                </label>
                <select
                  {...register("subjectId")}
                  onChange={(e) => {
                    const id = e.target.value || undefined;
                    setValue("subjectId", id);
                    const matched = allSubjects.find((s) => s.id === id);
                    if (matched) {
                      setValue("subject", matched.name, { shouldValidate: true });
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
                placeholder="Optional (e.g. 65)"
                {...register("totalQuestions", {
                  setValueAs: (value) => {
                    if (value === "" || value === null || value === undefined) {
                      return undefined;
                    }
                    const parsed = Number(value);
                    return Number.isNaN(parsed) ? undefined : parsed;
                  },
                })}
                className="text-xs"
              />
              {errors.totalQuestions && (
                <p className="text-[11px] text-destructive mt-1">
                  {errors.totalQuestions.message}
                </p>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" disabled={isPending}>
                {isPending ? (
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    {uploadingPdf ? "Uploading PDF..." : "Adding Paper..."}
                  </span>
                ) : (
                  "Add Paper"
                )}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
