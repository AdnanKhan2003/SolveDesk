"use client";

import React, { useState } from "react";
import { toast } from "sonner";
import { FileType, Loader2 } from "lucide-react";
import { Sparkles, Printer, FileText, Bookmark, Sigma } from "@/components/icons/animated-icons";
import { exportSubjectToDocx } from "@/lib/export-word";
import { exportSubjectToPdf } from "@/lib/export-pdf";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MathPreview } from "./math-preview";
import { EmptyState } from "@/components/common/empty-state";
import { FormulaRecord, SubjectNoteRecord } from "@/lib/store";

interface SubjectRevisionModalProps {
  subjectName: string;
  subjectCode?: string;
  courseTitle?: string;
  generalNotesMarkdown: string;
  lmrMarkdown: string;
  topicNotes: SubjectNoteRecord[];
  formulas: FormulaRecord[];
}

export function SubjectRevisionModal({
  subjectName,
  subjectCode,
  courseTitle,
  generalNotesMarkdown,
  lmrMarkdown,
  topicNotes,
  formulas,
}: SubjectRevisionModalProps) {
  const [open, setOpen] = useState(false);
  const [exporting, setExporting] = useState<"pdf" | "docx" | null>(null);

  const handleExport = async (fmt: "pdf" | "docx") => {
    setExporting(fmt);
    try {
      const payload = {
        subjectName,
        subjectCode,
        courseTitle,
        notesMarkdown: generalNotesMarkdown,
        lmrMarkdown,
        topicNotes,
        formulas,
      };
      const file =
        fmt === "pdf"
          ? await exportSubjectToPdf(payload)
          : await exportSubjectToDocx(payload);
      toast.success(`Exported ${file}`);
    } catch (err) {
      console.error("Revision pack export failed:", err);
      toast.error(`Failed to export ${fmt.toUpperCase()}`);
    } finally {
      setExporting(null);
    }
  };

  const nonEmptyTopics = topicNotes.filter(
    (t) => t.contentMarkdown && t.contentMarkdown.trim() !== ""
  );
  const hasGeneral = Boolean(generalNotesMarkdown?.trim());
  const hasLmr = Boolean(lmrMarkdown?.trim());
  const hasContent =
    hasGeneral || hasLmr || nonEmptyTopics.length > 0 || formulas.length > 0;

  return (
    <>
      <Button
        variant="outline"
        size="xs"
        onClick={() => setOpen(true)}
        className="gap-1.5 text-xs font-semibold border-primary/30 text-primary hover:bg-primary/10 shrink-0 h-7 px-2 sm:px-2.5 cursor-pointer"
        title="Open Printable Subject Revision Pack"
      >
        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
        <span className="hidden sm:inline">Revision Pack</span>
        <span className="sm:hidden">Pack</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl bg-card max-h-[85vh] flex flex-col p-4 sm:p-6 overflow-hidden">
          <DialogHeader className="pb-3 border-b border-border flex flex-col xs:flex-row xs:items-center justify-between gap-2.5">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <DialogTitle className="text-base font-bold text-foreground">
                  {subjectName} — Revision Pack
                </DialogTitle>
                {subjectCode && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-muted text-muted-foreground border border-border">
                    {subjectCode}
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                {courseTitle ? `${courseTitle} • ` : ""}
                Combined Topic Notes, Last-Minute Summary &amp; Formulas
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

          <div className="flex-1 overflow-auto py-4 space-y-6">
            {!hasContent ? (
              <EmptyState
                icon={Sparkles}
                title="Nothing in Revision Pack Yet"
                description="Write Topic Notes, Last-Minute Notes (LMR), or add Formulas to generate a printable revision pack."
              />
            ) : (
              <>
                {/* 1. Last Minute Revision */}
                {hasLmr && (
                  <section className="space-y-2.5">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                      <Bookmark className="w-4 h-4 text-amber-500" />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono">
                        Last-Minute Revision (LMR)
                      </h4>
                    </div>
                    <div className="p-3.5 rounded-lg border border-border bg-muted/20 text-xs">
                      <MathPreview content={lmrMarkdown} />
                    </div>
                  </section>
                )}

                {/* 2. Topic Notes */}
                {(nonEmptyTopics.length > 0 || hasGeneral) && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                      <FileText className="w-4 h-4 text-primary" />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono">
                        Topic Notes (
                        {nonEmptyTopics.length + (hasGeneral ? 1 : 0)})
                      </h4>
                    </div>

                    <div className="space-y-3">
                      {hasGeneral && (
                        <div className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1.5">
                          <span className="text-xs font-bold text-primary block">
                            General Overview
                          </span>
                          <MathPreview content={generalNotesMarkdown} />
                        </div>
                      )}
                      {nonEmptyTopics.map((topic) => (
                        <div
                          key={topic.id}
                          className="p-3.5 rounded-lg border border-border bg-muted/20 space-y-1.5"
                        >
                          <span className="text-xs font-bold text-primary block">
                            {topic.title}
                          </span>
                          <MathPreview content={topic.contentMarkdown} />
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 3. Formulas */}
                {formulas.length > 0 && (
                  <section className="space-y-3">
                    <div className="flex items-center gap-2 border-b border-border/60 pb-1.5">
                      <Sigma className="w-4 h-4 text-purple-500" />
                      <h4 className="text-xs font-bold uppercase tracking-wider font-mono">
                        Formulas ({formulas.length})
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {formulas.map((f) => (
                        <div
                          key={f.id}
                          className="p-3.5 rounded-lg border border-border bg-card space-y-2"
                        >
                          <span className="text-xs font-bold text-foreground block">
                            {f.title}
                          </span>
                          <div className="py-2 px-3 rounded bg-muted/40 border border-border/60 overflow-x-auto">
                            <MathPreview content={`$$${f.latexFormula}$$`} />
                          </div>
                          {f.description && (
                            <p className="text-[11px] text-muted-foreground">
                              {f.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
