"use client";

import React, { useRef, useState } from "react";
import { FileText } from "lucide-react";
import { useDefaultLayout, type LayoutStorage } from "react-resizable-panels";
import { HierarchyHeader } from "@/components/hierarchy/hierarchy-header";
import { LessonStatusSelect } from "@/components/hierarchy/lesson-status-select";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Skeleton } from "@/components/ui/skeleton";
import { ExamTimer } from "@/components/workspace/exam-timer";
import type { SnipResult } from "@/components/workspace/pdf-viewer";
import { useCanEdit, useLesson, useUpdateLessonStatus, useUploadAsset } from "@/hooks/use-hierarchy";
import { useMediaQuery } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { FormulasPanel } from "./formulas-panel";
import { NotesPanel, type NotesApi } from "./notes-panel";
import { ResourcePane } from "./resource-pane";

type RightTab = "notes" | "formulas";
type MobileTab = "pdf" | "notes";

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "px-3 h-full text-xs font-semibold border-b-2 transition-colors cursor-pointer",
        active ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

// localStorage throws when the browser blocks it
const storage: LayoutStorage = {
  getItem: (key) => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      localStorage.setItem(key, value);
    } catch {}
  },
};

// set on the Settings page
const readDefaultMobileTab = (): MobileTab =>
  storage.getItem("solvedesk:defaultMobileTab") === "notes" ? "notes" : "pdf";

const SHOW_PDF_KEY = "solvedesk:lesson-show-pdf";

export function LessonView({ id }: { id: string }) {
  const { data: lesson, error } = useLesson(id);
  const canEdit = useCanEdit(lesson?.userId);
  const updateStatus = useUpdateLessonStatus();
  const { mutateAsync: uploadAsset } = useUploadAsset();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const notesApi = useRef<NotesApi>(null);
  const [rightTab, setRightTab] = useState<RightTab>("notes");
  const [mobileTab, setMobileTab] = useState<MobileTab>(readDefaultMobileTab);
  const [showPdf, setShowPdf] = useState(() => storage.getItem(SHOW_PDF_KEY) === "true");

  const togglePdf = () => {
    setShowPdf(!showPdf);
    storage.setItem(SHOW_PDF_KEY, String(!showPdf));
  };

  const handleSnip = async ({ blob, page, rect, resourceId }: SnipResult & { resourceId: string }) => {
    if (!notesApi.current) throw new Error("Notes are still loading, try again in a moment");
    const asset = await uploadAsset({
      meta: { scope: "lesson", scopeId: id, resourceId, page, rect },
      image: blob,
    });
    notesApi.current.insert(`![Snip · p.${page}](${asset.url})`);
    setRightTab("notes");
    setMobileTab("notes");
  };

  const header = (
    <HierarchyHeader level="lesson" id={id}>
      {lesson && isDesktop && (
        <Button variant={showPdf ? "secondary" : "outline"} size="sm" aria-pressed={showPdf} onClick={togglePdf}>
          <FileText />
          {showPdf ? "Hide PDF" : "Show PDF"}
        </Button>
      )}
      <ExamTimer />
      {lesson && (
        <LessonStatusSelect
          value={lesson.status}
          disabled={!canEdit}
          onChange={(status) => updateStatus.mutate({ id, status, subjectId: lesson.subjectId })}
        />
      )}
    </HierarchyHeader>
  );

  if (!lesson || isDesktop === null) {
    return (
      <div className="flex flex-col h-full bg-background overflow-hidden">
        {header}
        {error ? (
          <p className="p-6 text-xs text-destructive">Lesson not found.</p>
        ) : (
          <Skeleton className="flex-1 m-4 rounded-xl" />
        )}
      </div>
    );
  }

  const pdfPane = (
    <ResourcePane
      lessonId={id}
      subjectId={lesson.subjectId}
      canEdit={canEdit}
      onSnip={canEdit ? handleSnip : undefined}
    />
  );

  const notesPane = (
    <div className="flex flex-col h-full min-h-0">
      <div className="h-10 px-2 border-b border-border bg-card flex items-center shrink-0" role="tablist">
        <TabButton active={rightTab === "notes"} onClick={() => setRightTab("notes")}>
          Notes
        </TabButton>
        <TabButton active={rightTab === "formulas"} onClick={() => setRightTab("formulas")}>
          Formulas
        </TabButton>
      </div>
      <div className={cn("flex-1 min-h-0", rightTab !== "notes" && "hidden")}>
        <NotesPanel lessonId={id} title={lesson.title} canEdit={canEdit} apiRef={notesApi} />
      </div>
      {rightTab === "formulas" && (
        <div className="flex-1 min-h-0">
          <FormulasPanel scope="lesson" scopeId={id} canEdit={canEdit} />
        </div>
      )}
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {header}
      {!isDesktop && (
        <div className="h-10 px-2 border-b border-border bg-card flex items-center shrink-0" role="tablist">
          <TabButton active={mobileTab === "pdf"} onClick={() => setMobileTab("pdf")}>
            PDF
          </TabButton>
          <TabButton active={mobileTab === "notes"} onClick={() => setMobileTab("notes")}>
            Notes
          </TabButton>
        </div>
      )}
      <Workspace
        pdf={pdfPane}
        notes={notesPane}
        showPdf={isDesktop ? showPdf : mobileTab === "pdf"}
        showNotes={isDesktop || mobileTab === "notes"}
      />
    </div>
  );
}

interface WorkspaceProps {
  pdf: React.ReactNode;
  notes: React.ReactNode;
  showPdf: boolean;
  showNotes: boolean;
}

// Both panels always stay in the tree, at every screen size: moving or unmounting one would reset the notes editor.
function Workspace({ pdf, notes, showPdf, showNotes }: WorkspaceProps) {
  const layout = useDefaultLayout({ id: "solvedesk-lesson-workspace", storage });
  const split = showPdf && showNotes;

  // nothing is downloaded until the PDF is first shown; after that it stays mounted, keeping its place and edits
  const [pdfOpened, setPdfOpened] = useState(showPdf);
  if (showPdf && !pdfOpened) setPdfOpened(true);

  // the panels library sets flex-grow and touch-action inline, hence the "!"
  const panelProps = (visible: boolean) => ({
    "data-only": visible && !split ? true : undefined,
    "data-closed": visible ? undefined : true,
    className: cn(!split && "touch-auto!"),
  });

  return (
    <div className="flex-1 min-h-0">
      <ResizablePanelGroup
        orientation="horizontal"
        defaultLayout={layout.defaultLayout}
        onLayoutChanged={layout.onLayoutChanged}
        className={cn("[&>[data-only]]:grow! [&>[data-closed]]:grow-0!", !split && "touch-auto!")}
      >
        <ResizablePanel id="pdf" defaultSize="50" minSize="25" {...panelProps(showPdf)}>
          <div className={cn("h-full", !showPdf && "hidden")}>{pdfOpened && pdf}</div>
        </ResizablePanel>
        {/* invisible, not removed: the library works out which panels it resizes from its position */}
        <ResizableHandle withHandle disabled={!split} className={cn(!split && "invisible w-0")} />
        <ResizablePanel id="notes" defaultSize="50" minSize="30" {...panelProps(showNotes)}>
          <div className={cn("h-full", !showNotes && "hidden")}>{notes}</div>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
