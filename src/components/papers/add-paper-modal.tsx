"use client";

import React, { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Upload, AlertCircle, FileCheck, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { createPaperSchema, CreatePaperInput } from "@/lib/validations/paper";
import { PaperRecord } from "@/lib/store";
import { uploadPaperPdf } from "@/lib/paper-files";
import { useCreatePaperMutation } from "@/hooks/use-papers-query";

interface AddPaperModalProps {
  onPaperAdded?: (paper: PaperRecord) => void;
}

export function AddPaperModal({ onPaperAdded }: AddPaperModalProps) {
  const [open, setOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const createPaperMutation = useCreatePaperMutation();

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
      subject: "",
      totalQuestions: 65,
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
        totalQuestions: Number(data.totalQuestions),
      });

      if (created) {
        let failedUpload: string | null = null;
        if (selectedFile) {
          try {
            await uploadPaperPdf(created.id, selectedFile, selectedFile.name);
          } catch (err) {
            failedUpload = err instanceof Error ? err.message : "Upload failed";
          }
        }

        onPaperAdded?.(created);
        reset();
        setSelectedFile(null);
        if (failedUpload) {
          setUploadError(
            `Paper created, but the PDF was not uploaded (${failedUpload}). You can upload it from the paper page.`
          );
        } else {
          setOpen(false);
        }
      }
    } catch (err) {
      console.error("Failed to create paper:", err);
    }
  };

  const isPending = isSubmitting || createPaperMutation.isPending;

  return (
    <>
      <Button
        onClick={() => setOpen(true)}
        className="gap-2 text-xs font-semibold"
      >
        <Plus className="w-4 h-4" />
        Add Question Paper
      </Button>

      <Dialog
        open={open}
        onOpenChange={(isOpen) => {
          setOpen(isOpen);
          if (!isOpen) setUploadError(null);
        }}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Add Question Paper
            </DialogTitle>
          </DialogHeader>

          {createPaperMutation.isError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-md flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {(createPaperMutation.error as { message?: string } | null)?.message ||
                  "Failed to add question paper"}
              </span>
            </div>
          )}

          {uploadError && (
            <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive text-xs rounded-md flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 pt-2">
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

            <div>
              <label className="text-xs font-medium text-foreground mb-1 block">
                Total Questions
              </label>
              <Input
                type="number"
                min={1}
                max={500}
                {...register("totalQuestions", { valueAsNumber: true })}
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
                    Adding Paper...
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
