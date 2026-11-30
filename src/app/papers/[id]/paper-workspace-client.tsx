"use client";

import React, { useState } from "react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { setActiveQuestionId } from "@/store/slices/workspace-slice";
import {
  usePaperQuery,
  useQuestionsQuery,
  useUpdateQuestionStatusMutation,
  useCreateQuestionMutation,
} from "@/hooks/use-papers-query";
import { PageHeader } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { RevisionCheatSheetModal } from "@/components/workspace/revision-cheat-sheet-modal";
import { PdfPane } from "@/components/workspace/pdf-pane";
import { NotesPane } from "@/components/workspace/notes-pane";
import { WorkspaceSkeleton } from "@/components/common/skeletons";
import { QuestionRecord } from "@/lib/store";
import { QuestionStatus } from "@/lib/validations/question";

interface PaperWorkspaceClientProps {
  paperId: string;
}

export function PaperWorkspaceClient({ paperId }: PaperWorkspaceClientProps) {
  const dispatch = useAppDispatch();
  const reduxActiveQuestionId = useAppSelector(
    (state) => state.workspace.activeQuestionId
  );

  const { data: paper, isLoading: paperLoading } = usePaperQuery(paperId);
  const { data: questions = [], isLoading: questionsLoading } =
    useQuestionsQuery(paperId);
  const updateStatusMutation = useUpdateQuestionStatusMutation(paperId);
  const createQuestionMutation = useCreateQuestionMutation(paperId);

  const [selectedQuestionId, setSelectedQuestionId] = useState<string | null>(null);
  const [snipError, setSnipError] = useState<string | null>(null);

  const activeQuestion =
    questions.find(
      (q) => q.id === (selectedQuestionId ?? reduxActiveQuestionId)
    ) ??
    questions[0] ??
    null;

  const handleSelectQuestion = (q: QuestionRecord) => {
    setSelectedQuestionId(q.id);
    dispatch(setActiveQuestionId(q.id));
  };

  const handleUpdateStatus = async (status: QuestionStatus) => {
    if (!activeQuestion) return;

    await updateStatusMutation.mutateAsync({
      questionId: activeQuestion.id,
      status,
    });
  };

  const handleSnipComplete = async (snipDataUrl: string, page: number) => {
    const nextIndex = questions.length + 1;
    setSnipError(null);
    try {
      const newQuestion = await createQuestionMutation.mutateAsync({
        paperId,
        questionNumber: `Q${nextIndex}`,
        pageNumber: page,
        status: "unattempted",
        snipImage: snipDataUrl,
        promptText: `**[Snipped Question Q${nextIndex} - Page ${page}]**`,
      });

      if (newQuestion) {
        handleSelectQuestion(newQuestion);
      }
    } catch (err) {
      const message = (err as { message?: string } | null)?.message;
      setSnipError(message || "Could not save the snipped question");
    }
  };

  if (paperLoading || questionsLoading) {
    return <WorkspaceSkeleton />;
  }

  const solvedCount = questions.filter((q) => q.status === "solved").length;
  const doubtCount = questions.filter((q) => q.status === "doubt").length;
  const revisionCount = questions.filter((q) => q.status === "revision").length;

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Question Papers", href: "/papers" },
          { label: paper?.title || "Question Paper" },
          ...(activeQuestion ? [{ label: activeQuestion.questionNumber }] : []),
        ]}
        badge={paper?.examYear}
      >
        <div className="flex items-center gap-2.5 text-xs">
          <span className="text-muted-foreground font-medium">Progress:</span>
          <span className="font-bold text-emerald-500">
            {solvedCount} / {paper?.totalQuestions || questions.length} Solved
          </span>

          {snipError && <span className="text-destructive font-medium">{snipError}</span>}

          {doubtCount > 0 && <StatusBadge status="doubt" size="xs" />}
          {revisionCount > 0 && <StatusBadge status="revision" size="xs" />}

          <span className="text-border">|</span>

          <RevisionCheatSheetModal
            paperId={paperId}
            paperTitle={paper?.title || "Question Paper"}
            examYear={paper?.examYear}
            questions={questions}
          />
        </div>
      </PageHeader>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-[55%] h-full min-w-[400px]">
          <PdfPane
            paperId={paperId}
            questions={questions}
            activeQuestion={activeQuestion}
            onSelectQuestion={handleSelectQuestion}
            onSnipComplete={handleSnipComplete}
          />
        </div>

        <div className="flex-1 h-full min-w-[380px]">
          <NotesPane
            paperId={paperId}
            activeQuestion={activeQuestion}
            onUpdateStatus={handleUpdateStatus}
          />
        </div>
      </div>
    </div>
  );
}
