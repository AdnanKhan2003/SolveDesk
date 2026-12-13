"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { FileType } from "lucide-react";
import { Sparkles, Printer, FileText, Sigma, Loader2 } from "@/components/icons/animated-icons";
import { exportPaperRevisionToDocx } from "@/lib/export-word";
import { exportPaperRevisionToPdf } from "@/lib/export-pdf";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MathPreview } from "./math-preview";
import { EmptyState } from "@/components/common/empty-state";
import {
  useNotesByPaperQuery,
  useFormulasQuery,
} from "@/hooks/use-notes-query";
import { QuestionRecord } from "@/lib/store";

interface RevisionCheatSheetModalProps {
  paperId: string;
  paperTitle: string;
  examYear?: string;
  questions?: QuestionRecord[];
}

export function RevisionCheatSheetModal({
  paperId,
  paperTitle,
  examYear,
  questions = [],
}: RevisionCheatSheetModalProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);

  // React Query hooks via Axios
  const { data: allNotes = [], isLoading: notesLoading } = useNotesByPaperQuery(
    paperId,
    open
  );
  const { data: formulas = [], isLoading: formulasLoading } = useFormulasQuery(
    paperId,
    open
  );

  const notes = allNotes.filter(
    (n) => n.lmrMarkdown && n.lmrMarkdown.trim() !== ""
  );
  const loading = notesLoading || formulasLoading;

  const getQuestionLabel = (questionId: string) => {
    const q = questions.find((item) => item.id === questionId);
    return q ? q.questionNumber : "Note";
  };

  const hasContent = notes.length > 0 || formulas.length > 0;

  const handleExport = async (fmt: "pdf" | "docx") => {
    setExporting(fmt);
    try {
      const payload = {
        paperTitle,
        examYear,
        notes: notes.map((n) => ({
          label: getQuestionLabel(n.questionId),
          lmrMarkdown: n.lmrMarkdown,
        })),
        formulas,
      };
      const file =
        fmt === "pdf"
          ? await exportPaperRevisionToPdf(payload)
          : await exportPaperRevisionToDocx(payload);
      toast.success(`Exported ${file}`);
    } catch (err) {
      console.error("Revision sheet export failed:", err);
      toast.error(`Failed to export ${fmt.toUpperCase()}`);
    } finally {
      setExporting(null);
    }
  };

  return (
    <>
      <Button
        variant="outline"
        size="xs"
        onClick={() => setOpen(true)}
        className="gap-1 sm:gap-1.5 text-xs font-semibold border-primary/30 text-primary hover:bg-primary/10 shrink-0 shadow-xs h-7 px-2 sm:px-2.5"
        title="Open Last Minute Revision Cheat Sheet"
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
        <span className="hidden sm:inline">Revision Sheet</span>
        <span className="sm:hidden">Revision</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl bg-card max-h-[85vh] flex flex-col p-4 sm:p-6 overflow-hidden">
          {/* Header */}
          <DialogHeader className="pb-3 border-b border-border flex flex-col xs:flex-row xs:items-center justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base font-bold text-foreground">
                  Exam Revision Cheat Sheet
                </DialogTitle>
                {examYear && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                    {examYear}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {paperTitle} • High-yield takeaways & pinned formulas
              </p>
            </div>

            <div className="flex items-center gap-1.5 mr-6 print:hidden self-start xs:self-auto flex-wrap">
              <Button
                variant="outline"
                size="xs"
                disabled={!hasContent || exporting !== null}
                onClick={() => handleExport("pdf")}
                className="gap-1 text-xs cursor-pointer"
              >
                {exporting === "pdf" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileText className="w-3.5 h-3.5 text-rose-500" />
                )}
                <span>PDF</span>
              </Button>
              <Button
                variant="outline"
                size="xs"
                disabled={!hasContent || exporting !== null}
                onClick={() => handleExport("docx")}
                className="gap-1 text-xs cursor-pointer"
              >
                {exporting === "docx" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <FileType className="w-3.5 h-3.5 text-blue-500" />
                )}
                <span>Word</span>
              </Button>
              <Button
                variant="outline"
                size="xs"
                onClick={() => window.print()}
                className="gap-1.5 text-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print</span>
              </Button>
            </div>
          </DialogHeader>

          {/* Content Body */}
          <div className="flex-1 overflow-auto py-4 space-y-6">
            {loading ? (
              <div className="flex flex-col items-center justify-center p-12 text-muted-foreground gap-2">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="text-xs">Compiling revision summary...</span>
              </div>
            ) : !hasContent ? (
              <EmptyState
                icon={Sparkles}
                title="No LMR Notes or Formulas Yet"
                description="Write key takeaways in the 'Last Minute Revision' tab or pin formulas to populate this cheat sheet."
              />
            ) : (
              <>
                {/* 1. LMR Takeaways */}
                {notes.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                      <FileText className="w-4 h-4 text-primary" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground font-mono">
                        High-Yield LMR Takeaways ({notes.length})
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 gap-2.5">
                      {notes.map((note) => (
                        <div
                          key={note.id}
                          className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1.5"
                        >
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                              {getQuestionLabel(note.questionId)}
                            </span>
                          </div>
                          <div className="text-xs leading-relaxed text-foreground">
                            <MathPreview content={note.lmrMarkdown} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Pinned Formulas */}
                {formulas.length > 0 && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                      <Sigma className="w-4 h-4 text-purple-500" />
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground font-mono">
                        Pinned Exam Formulas ({formulas.length})
                      </h4>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {formulas.map((form) => (
                        <div
                          key={form.id}
                          className="p-3.5 rounded-lg border border-border bg-card shadow-xs space-y-2"
                        >
                          <span className="text-xs font-bold text-foreground block">
                            {form.title}
                          </span>
                          <div className="py-2 px-3 rounded bg-muted/40 border border-border/60">
                            <MathPreview content={`$$${form.latexFormula}$$`} />
                          </div>
                          {form.description && (
                            <p className="text-[11px] text-muted-foreground">
                              {form.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
