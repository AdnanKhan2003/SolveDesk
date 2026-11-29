"use client";

import React, { useState } from "react";
import { RealPdfViewer } from "./real-pdf-viewer";
import { QuestionPaletteModal } from "./question-palette-modal";
import { QuestionRecord } from "@/lib/store";
import { QuestionStatus } from "@/lib/validations/question";

interface PdfPaneProps {
  paperId: string;
  questions: QuestionRecord[];
  activeQuestion: QuestionRecord | null;
  onSelectQuestion: (question: QuestionRecord) => void;
  onSnipComplete: (snipDataUrl: string, pageNumber: number) => void;
}

export function PdfPane({
  paperId,
  questions,
  activeQuestion,
  onSelectQuestion,
  onSnipComplete,
}: PdfPaneProps) {
  const [currentPage, setCurrentPage] = useState<number>(
    activeQuestion?.pageNumber || 1
  );
  const [statusFilter, setStatusFilter] = useState<"all" | QuestionStatus>("all");

  const handleSelectQuestion = (q: QuestionRecord) => {
    setCurrentPage(q.pageNumber);
    onSelectQuestion(q);
  };

  const filteredQuestions =
    statusFilter === "all"
      ? questions
      : questions.filter((q) => q.status === statusFilter);

  const doubtCount = questions.filter((q) => q.status === "doubt").length;
  const revisionCount = questions.filter((q) => q.status === "revision").length;
  const solvedCount = questions.filter((q) => q.status === "solved").length;

  return (
    <div className="flex flex-col h-full bg-background border-r border-border overflow-hidden select-none">
      {/* Question Selector Strip + Exam Palette */}
      <div className="px-3 py-1.5 border-b border-border bg-card/60 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs py-0.5 min-w-0 scrollbar-none">
          {/* Quick Filter Pill Buttons */}
          <div className="flex items-center gap-1 border-r border-border/80 pr-2 mr-1 shrink-0">
            <button
              onClick={() => setStatusFilter("all")}
              className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors ${
                statusFilter === "all"
                  ? "bg-primary text-primary-foreground font-bold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              All ({questions.length})
            </button>
            {doubtCount > 0 && (
              <button
                onClick={() => setStatusFilter("doubt")}
                className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors flex items-center gap-1 ${
                  statusFilter === "doubt"
                    ? "bg-rose-500 text-white font-bold"
                    : "text-rose-500 hover:bg-rose-500/10"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                Doubt ({doubtCount})
              </button>
            )}
            {revisionCount > 0 && (
              <button
                onClick={() => setStatusFilter("revision")}
                className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors flex items-center gap-1 ${
                  statusFilter === "revision"
                    ? "bg-amber-500 text-black font-bold"
                    : "text-amber-500 hover:bg-amber-500/10"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                Revise ({revisionCount})
              </button>
            )}
            {solvedCount > 0 && (
              <button
                onClick={() => setStatusFilter("solved")}
                className={`px-1.5 py-0.5 rounded text-[11px] font-medium transition-colors flex items-center gap-1 ${
                  statusFilter === "solved"
                    ? "bg-emerald-500 text-white font-bold"
                    : "text-emerald-500 hover:bg-emerald-500/10"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                Solved ({solvedCount})
              </button>
            )}
          </div>

          {/* Question Number Badges */}
          {filteredQuestions.length > 0 ? (
            filteredQuestions.map((q) => {
              const isSelected = activeQuestion?.id === q.id;
              return (
                <button
                  key={q.id}
                  onClick={() => handleSelectQuestion(q)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium transition-all shrink-0 ${
                    isSelected
                      ? "bg-primary text-primary-foreground shadow-sm font-bold"
                      : "bg-muted/70 hover:bg-muted text-foreground border border-border"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      q.status === "solved"
                        ? "bg-emerald-500"
                        : q.status === "doubt"
                        ? "bg-rose-500"
                        : q.status === "revision"
                        ? "bg-amber-500"
                        : "bg-muted-foreground/40"
                    }`}
                  />
                  <span>{q.questionNumber}</span>
                </button>
              );
            })
          ) : (
            <span className="text-[11px] text-muted-foreground italic">
              No {statusFilter} questions
            </span>
          )}
        </div>

        {/* Palette Modal Button */}
        <QuestionPaletteModal
          questions={questions}
          activeQuestion={activeQuestion}
          onSelectQuestion={handleSelectQuestion}
        />
      </div>

      {/* Real PDF Canvas Viewer with Snip Tool */}
      <div className="flex-1 overflow-hidden">
        <RealPdfViewer
          paperId={paperId}
          currentPage={currentPage}
          onPageChange={setCurrentPage}
          onTotalPagesDetected={() => {}}
          onSnipComplete={onSnipComplete}
        />
      </div>
    </div>
  );
}
