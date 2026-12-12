"use client";

import React, { useState } from "react";
import { LayoutGrid } from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuestionRecord } from "@/lib/store";
import { StatusBadge } from "@/components/common/status-badge";

interface QuestionPaletteModalProps {
  questions: QuestionRecord[];
  activeQuestion: QuestionRecord | null;
  onSelectQuestion: (question: QuestionRecord) => void;
}

export function QuestionPaletteModal({
  questions,
  activeQuestion,
  onSelectQuestion,
}: QuestionPaletteModalProps) {
  const [open, setOpen] = useState(false);

  const solvedCount = questions.filter((q) => q.status === "solved").length;
  const doubtCount = questions.filter((q) => q.status === "doubt").length;
  const revisionCount = questions.filter((q) => q.status === "revision").length;
  const unattemptedCount = questions.filter(
    (q) => q.status === "unattempted"
  ).length;

  return (
    <>
      <Button
        variant="outline"
        size="xs"
        onClick={() => setOpen(true)}
        className="h-7 text-xs gap-1.5 font-medium shrink-0"
        title="Open Question Palette Grid"
      >
        <LayoutGrid className="w-3.5 h-3.5 text-primary" />
        <span className="hidden sm:inline">Palette ({questions.length})</span>
        <span className="sm:hidden font-mono">({questions.length})</span>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl bg-card max-h-[85vh] flex flex-col p-4 sm:p-6">
          <DialogHeader className="pb-3 border-b border-border">
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="text-base font-bold text-foreground">
                  Exam Question Palette
                </DialogTitle>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Click any question number to jump to its page and solution.
                </p>
              </div>
            </div>

            {/* Status Legend */}
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-3">
              <StatusBadge status="solved" label={`${solvedCount} Solved`} size="xs" />
              <StatusBadge status="doubt" label={`${doubtCount} Doubt`} size="xs" />
              <StatusBadge status="revision" label={`${revisionCount} Revision`} size="xs" />
              <StatusBadge
                status="unattempted"
                label={`${unattemptedCount} Unattempted`}
                size="xs"
              />
            </div>
          </DialogHeader>

          {/* Grid of Questions */}
          <div className="flex-1 overflow-auto py-4">
            <div className="grid grid-cols-4 xs:grid-cols-5 sm:grid-cols-8 md:grid-cols-10 gap-2">
              {questions.map((q) => {
                const isSelected = activeQuestion?.id === q.id;

                let borderBg =
                  "bg-muted/30 border-border text-foreground hover:bg-muted";
                if (q.status === "solved") {
                  borderBg =
                    "bg-emerald-500/15 border-emerald-500/40 text-emerald-500 hover:bg-emerald-500/25";
                } else if (q.status === "doubt") {
                  borderBg =
                    "bg-rose-500/15 border-rose-500/40 text-rose-500 hover:bg-rose-500/25";
                } else if (q.status === "revision") {
                  borderBg =
                    "bg-amber-500/15 border-amber-500/40 text-amber-500 hover:bg-amber-500/25";
                }

                return (
                  <button
                    key={q.id}
                    onClick={() => {
                      onSelectQuestion(q);
                      setOpen(false);
                    }}
                    className={`h-10 rounded-lg border flex flex-col items-center justify-center transition-all ${borderBg} ${
                      isSelected
                        ? "ring-2 ring-primary ring-offset-2 ring-offset-background font-bold shadow-sm"
                        : "font-medium"
                    }`}
                  >
                    <span className="text-xs leading-none">
                      {q.questionNumber}
                    </span>
                    <span className="text-[9px] text-muted-foreground font-mono mt-0.5 leading-none">
                      p.{q.pageNumber}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
