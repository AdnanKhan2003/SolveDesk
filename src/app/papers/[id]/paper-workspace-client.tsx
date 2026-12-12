"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { FileText, Bookmark } from "@/components/icons/animated-icons";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setActiveQuestionId } from "@/store/slices/workspace-slice";
import {
  usePaperQuery,
  useQuestionsQuery,
  useUpdateQuestionStatusMutation,
  useCreateQuestionMutation,
} from "@/hooks/use-papers-query";
import { useSubjectQuery } from "@/hooks/use-subjects-query";
import { useCourseQuery } from "@/hooks/use-courses-query";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { RevisionCheatSheetModal } from "@/components/workspace/revision-cheat-sheet-modal";
import { ExamTimer } from "@/components/workspace/exam-timer";
import { PdfPane } from "@/components/workspace/pdf-pane";
import { NotesPane } from "@/components/workspace/notes-pane";
import { WorkspaceSkeleton } from "@/components/common/skeletons";
import { QuestionRecord } from "@/lib/store";
import { QuestionStatus } from "@/lib/validations/question";
import { usePageTitle } from "@/hooks/use-page-title";
import { cn } from "@/lib/utils";

interface PaperWorkspaceClientProps {
  paperId: string;
}

export function PaperWorkspaceClient({ paperId }: PaperWorkspaceClientProps) {
  const dispatch = useAppDispatch();
  const reduxActiveQuestionId = useAppSelector(
    (state) => state.workspace.activeQuestionId
  );

  const { data: paper, isLoading: paperLoading } = usePaperQuery(paperId);
  usePageTitle(paper?.title);
  const { data: linkedSubject } = useSubjectQuery(paper?.subjectId || "");
  const { data: linkedCourse } = useCourseQuery(linkedSubject?.courseId || "");
  const { data: questions = [], isLoading: questionsLoading } =
    useQuestionsQuery(paperId);
  const updateStatusMutation = useUpdateQuestionStatusMutation(paperId);
  const createQuestionMutation = useCreateQuestionMutation(paperId);

  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [mobileTab, setMobileTab] = useState<"pdf" | "notes">("pdf");

  useEffect(() => {
    try {
      const savedTab = localStorage.getItem("solvedesk:defaultMobileTab");
      if (savedTab === "pdf" || savedTab === "notes") {
        setMobileTab(savedTab);
      }
    } catch {
      // Ignore storage access issues
    }
  }, []);
  const [pendingSnip, setPendingSnip] = useState<{
    id: number;
    markdown: string;
  } | null>(null);

  const activeQuestion: QuestionRecord =
    questions.find(
      (q) => q.id === (selectedQuestionId ?? reduxActiveQuestionId)
    ) ??
    questions[0] ?? {
      id: `q-${paperId}-general`,
      paperId,
      questionNumber: "General",
      pageNumber: 1,
      status: "unattempted",
    };

  const handleSelectQuestion = (q: QuestionRecord) => {
    setSelectedQuestionId(q.id);
    dispatch(setActiveQuestionId(q.id));
  };

  const handleUpdateStatus = async (status: QuestionStatus) => {
    if (!activeQuestion) return;

    try {
      await updateStatusMutation.mutateAsync({
        questionId: activeQuestion.id,
        status,
      });
      toast.success(`Marked as ${status}`);
    } catch (err) {
      console.error("Failed to update status:", err);
      toast.error("Failed to update status");
    }
  };

  const handleRenameQuestion = async (questionNumber: string) => {
    if (!activeQuestion || !questionNumber.trim()) return;
    try {
      await updateStatusMutation.mutateAsync({
        questionId: activeQuestion.id,
        questionNumber: questionNumber.trim(),
      });
      toast.success(`Renamed to ${questionNumber.trim()}`);
    } catch (err) {
      console.error("Failed to rename question:", err);
      toast.error("Failed to rename question");
    }
  };

  const handleSnipComplete = async (snipDataUrl: string, page: number) => {
    setPendingSnip({
      id: Date.now(),
      markdown: `![Snip - Page ${page}](${snipDataUrl})\n\n**[Snipped from Page ${page}]**`,
    });
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileTab("notes");
    }
  };

  const solvedCount = questions.filter((q) => q.status === "solved").length;
  const doubtCount = questions.filter((q) => q.status === "doubt").length;
  const revisionCount = questions.filter((q) => q.status === "revision").length;

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Reusable Page Header with Title as Navigational Breadcrumb */}
      <PageHeader
        title={[
          ...(linkedSubject
            ? [
                { label: "Courses", href: "/courses" },
                ...(linkedCourse
                  ? [{ label: linkedCourse.title, href: `/courses/${linkedCourse.id}` }]
                  : []),
                { label: linkedSubject.name, href: `/subjects/${linkedSubject.id}` },
              ]
            : [
                { label: "Question Papers", href: "/papers" },
              ]),
          { label: paper?.title || "Question Paper" },
          ...(activeQuestion
            ? [
                {
                  label:
                    activeQuestion.questionNumber === "General"
                      ? "Paper Notes"
                      : activeQuestion.questionNumber,
                },
              ]
            : []),
        ]}
        badge={paper?.examYear}
      />

      {/* Workspace Sub-Toolbar (Progress, Timer & Cheat Sheet) */}
      <div className="h-10 px-3 sm:px-4 border-b border-border bg-muted/20 flex items-center justify-between gap-2 shrink-0 select-none">
        <div className="flex items-center gap-2 text-xs min-w-0">
          <span className="text-muted-foreground font-medium hidden sm:inline">
            Progress:
          </span>
          <span className="font-bold text-emerald-500 whitespace-nowrap">
            <span className="hidden sm:inline">
              {solvedCount} / {paper?.totalQuestions || questions.length} Solved
            </span>
            <span className="sm:hidden">
              {solvedCount}/{paper?.totalQuestions || questions.length}
            </span>
          </span>
          <span className="hidden md:inline-flex items-center gap-1.5">
            {doubtCount > 0 && <StatusBadge status="doubt" size="xs" />}
            {revisionCount > 0 && <StatusBadge status="revision" size="xs" />}
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ExamTimer />
          <RevisionCheatSheetModal
            paperId={paperId}
            paperTitle={paper?.title || "Question Paper"}
            examYear={paper?.examYear}
            questions={questions}
          />
        </div>
      </div>

      {/* Mobile / Tablet Segmented Tab Bar (< lg) */}
      <div className="lg:hidden px-3 py-1.5 border-b border-border bg-card/70 flex items-center shrink-0">
        <div className="flex items-center bg-muted/60 p-0.5 rounded-lg border border-border w-full">
          <button
            type="button"
            onClick={() => setMobileTab("pdf")}
            className={cn(
              "flex-1 py-1 px-3 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer",
              mobileTab === "pdf"
                ? "bg-card text-foreground shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <FileText className="w-3.5 h-3.5 text-primary" />
            <span>Question Paper</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("notes")}
            className={cn(
              "flex-1 py-1 px-3 text-xs font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 cursor-pointer",
              mobileTab === "notes"
                ? "bg-card text-foreground shadow-xs font-bold"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-500" />
            <span>Solution & Formulas</span>
          </button>
        </div>
      </div>

      {/* Main 2-Panel Split: Desktop Side-by-Side (lg+) | Mobile/Tablet Tab Switch (< lg) */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Panel: Question Paper (PDF) */}
        <div
          className={cn(
            "h-full w-full lg:w-[55%] lg:min-w-[380px] lg:border-r border-border min-h-0",
            mobileTab === "pdf" ? "flex flex-col" : "hidden lg:flex lg:flex-col"
          )}
        >
          <PdfPane
            paperId={paperId}
            pdfUrl={paper?.pdfUrl}
            questions={questions}
            activeQuestion={activeQuestion}
            onSelectQuestion={handleSelectQuestion}
            onSnipComplete={handleSnipComplete}
          />
        </div>

        {/* Right Panel: Notes + LMR + Formula Tabs */}
        <div
          className={cn(
            "h-full w-full flex-1 lg:min-w-[360px] min-h-0",
            mobileTab === "notes" ? "flex flex-col" : "hidden lg:flex lg:flex-col"
          )}
        >
          <NotesPane
            paperId={paperId}
            activeQuestion={activeQuestion}
            onUpdateStatus={handleUpdateStatus}
            onRenameQuestion={handleRenameQuestion}
            pendingSnip={pendingSnip}
          />
        </div>
      </div>
    </div>
  );
}
