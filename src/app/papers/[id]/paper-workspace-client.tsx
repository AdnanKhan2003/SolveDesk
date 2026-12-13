"use client";

import React, { useCallback, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { Columns2, PanelLeft, PanelRight } from "lucide-react";
import { useGroupRef, usePanelRef, type Layout } from "react-resizable-panels";
import { FileText, Bookmark } from "@/components/icons/animated-icons";
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable";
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

type DesktopLayoutMode = "pdf-full" | "split" | "notes-full";

const DESKTOP_MEDIA_QUERY = "(min-width: 1024px)";

function subscribeDesktopMedia(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia(DESKTOP_MEDIA_QUERY);
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getDesktopSnapshot() {
  return window.matchMedia(DESKTOP_MEDIA_QUERY).matches;
}

function getDesktopServerSnapshot() {
  return true;
}

function subscribeNoop() {
  return () => {};
}

function getSavedMobileTabSnapshot(): "pdf" | "notes" {
  try {
    const savedTab = localStorage.getItem("solvedesk:defaultMobileTab");
    if (savedTab === "pdf" || savedTab === "notes") return savedTab;
  } catch {
    // Ignore storage access issues
  }
  return "pdf";
}

function getSavedMobileTabServerSnapshot(): "pdf" | "notes" {
  return "pdf";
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
  const [mobileTabOverride, setMobileTab] = useState<"pdf" | "notes" | null>(null);
  const defaultMobileTab = useSyncExternalStore(
    subscribeNoop,
    getSavedMobileTabSnapshot,
    getSavedMobileTabServerSnapshot
  );
  const mobileTab = mobileTabOverride ?? defaultMobileTab;
  const [layoutMode, setLayoutMode] = useState<DesktopLayoutMode>("split");
  const isDesktop = useSyncExternalStore(
    subscribeDesktopMedia,
    getDesktopSnapshot,
    getDesktopServerSnapshot
  );
  const groupRef = useGroupRef();
  const pdfPanelRef = usePanelRef();
  const notesPanelRef = usePanelRef();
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

  const applyDesktopLayout = useCallback(
    (target: DesktopLayoutMode) => {
      const nextMode: DesktopLayoutMode =
        target !== "split" && layoutMode === target ? "split" : target;

      if (nextMode === "pdf-full") {
        groupRef.current?.setLayout({ pdf: 100, notes: 0 });
      } else if (nextMode === "notes-full") {
        groupRef.current?.setLayout({ pdf: 0, notes: 100 });
      } else {
        groupRef.current?.setLayout({ pdf: 50, notes: 50 });
      }
      setLayoutMode(nextMode);
    },
    [groupRef, layoutMode]
  );

  const handleLayoutChanged = useCallback((layout: Layout) => {
    const pdfSize = layout.pdf ?? 50;
    const notesSize = layout.notes ?? 50;
    if (notesSize <= 1) {
      setLayoutMode("pdf-full");
    } else if (pdfSize <= 1) {
      setLayoutMode("notes-full");
    } else {
      setLayoutMode("split");
    }
  }, []);

  const handleSnipComplete = async (snipDataUrl: string, page: number) => {
    setPendingSnip({
      id: Date.now(),
      markdown: `![Snip - Page ${page}](${snipDataUrl})\n\n**[Snipped from Page ${page}]**`,
    });
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setMobileTab("notes");
    } else if (notesPanelRef.current?.isCollapsed()) {
      groupRef.current?.setLayout({ pdf: 50, notes: 50 });
      setLayoutMode("split");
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
          {/* Desktop Split / Full-Screen Panel Controls */}
          <div
            className="hidden lg:inline-flex items-center bg-muted/60 p-0.5 rounded-md border border-border"
            role="group"
            aria-label="Workspace pane layout"
          >
            <button
              type="button"
              onClick={() => applyDesktopLayout("pdf-full")}
              title={
                layoutMode === "pdf-full"
                  ? "Restore 50/50 split view"
                  : "View Question Paper full screen (100%)"
              }
              aria-pressed={layoutMode === "pdf-full"}
              className={cn(
                "px-2 py-1 text-[11px] font-medium rounded-sm transition-colors flex items-center gap-1 cursor-pointer",
                layoutMode === "pdf-full"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PanelLeft className="w-3.5 h-3.5 text-primary" />
              <span>PDF Full</span>
            </button>
            <button
              type="button"
              onClick={() => applyDesktopLayout("split")}
              title="Half / Equal Split View (50% / 50%)"
              aria-pressed={layoutMode === "split"}
              className={cn(
                "px-2 py-1 text-[11px] font-medium rounded-sm transition-colors flex items-center gap-1 cursor-pointer",
                layoutMode === "split"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <Columns2 className="w-3.5 h-3.5" />
              <span>Half (50/50)</span>
            </button>
            <button
              type="button"
              onClick={() => applyDesktopLayout("notes-full")}
              title={
                layoutMode === "notes-full"
                  ? "Restore 50/50 split view"
                  : "View Notes & Formulas full screen (100%)"
              }
              aria-pressed={layoutMode === "notes-full"}
              className={cn(
                "px-2 py-1 text-[11px] font-medium rounded-sm transition-colors flex items-center gap-1 cursor-pointer",
                layoutMode === "notes-full"
                  ? "bg-card text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <PanelRight className="w-3.5 h-3.5 text-amber-500" />
              <span>Notes Full</span>
            </button>
          </div>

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

      {/* Main 2-Panel Split: Resizable on Desktop (lg+) | Tab Switch on Mobile/Tablet (< lg) */}
      <div className="flex-1 flex flex-col overflow-hidden min-h-0">
        {isDesktop ? (
          <ResizablePanelGroup
            id={`paper-workspace-${paperId}`}
            groupRef={groupRef}
            orientation="horizontal"
            onLayoutChanged={handleLayoutChanged}
            className="flex-1 min-h-0"
          >
            {/* Left Panel: Question Paper (PDF) */}
            <ResizablePanel
              id="pdf"
              panelRef={pdfPanelRef}
              defaultSize="55%"
              minSize="22%"
              collapsible
              collapsedSize="0%"
              className="flex flex-col min-h-0"
            >
              <PdfPane
                paperId={paperId}
                pdfUrl={paper?.pdfUrl}
                questions={questions}
                activeQuestion={activeQuestion}
                onSelectQuestion={handleSelectQuestion}
                onSnipComplete={handleSnipComplete}
              />
            </ResizablePanel>

            <ResizableHandle
              withHandle
              disableDoubleClick
              onDoubleClick={() => applyDesktopLayout("split")}
              title="Drag to resize panels • Double-click for 50/50 split"
            />

            {/* Right Panel: Notes + LMR + Formula Tabs */}
            <ResizablePanel
              id="notes"
              panelRef={notesPanelRef}
              defaultSize="45%"
              minSize="22%"
              collapsible
              collapsedSize="0%"
              className="flex flex-col min-h-0"
            >
              <NotesPane
                paperId={paperId}
                activeQuestion={activeQuestion}
                onUpdateStatus={handleUpdateStatus}
                onRenameQuestion={handleRenameQuestion}
                pendingSnip={pendingSnip}
              />
            </ResizablePanel>
          </ResizablePanelGroup>
        ) : (
          <div className="flex-1 flex flex-col overflow-hidden min-h-0">
            {/* Mobile Left Panel: Question Paper (PDF) */}
            <div
              className={cn(
                "h-full w-full flex-1 min-h-0",
                mobileTab === "pdf" ? "flex flex-col" : "hidden"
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

            {/* Mobile Right Panel: Notes + LMR + Formula Tabs */}
            <div
              className={cn(
                "h-full w-full flex-1 min-h-0",
                mobileTab === "notes" ? "flex flex-col" : "hidden"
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
        )}
      </div>
    </div>
  );
}
