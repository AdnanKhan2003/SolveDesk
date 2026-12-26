"use client";

import React, { useRef, useState } from "react";
import { useDefaultLayout } from "react-resizable-panels";
import { HierarchyHeader } from "@/components/hierarchy/hierarchy-header";
import { LessonStatusSelect } from "@/components/hierarchy/lesson-status-select";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { Skeleton } from "@/components/ui/skeleton";
import { ExamTimer } from "@/components/workspace/exam-timer";
import type { SnipResult } from "@/components/workspace/pdf-viewer";
import { useCanEdit, useLesson, useUpdateNode, useUploadAsset } from "@/hooks/use-hierarchy";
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

// set on the Settings page
function readDefaultMobileTab(): MobileTab {
  try {
    return localStorage.getItem("solvedesk:defaultMobileTab") === "notes" ? "notes" : "pdf";
  } catch {
    return "pdf";
  }
}

export function LessonView({ id }: { id: string }) {
  const { data: lesson, error } = useLesson(id);
  const canEdit = useCanEdit(lesson?.userId);
  const update = useUpdateNode("lesson");
  const { mutateAsync: uploadAsset } = useUploadAsset();
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const notesApi = useRef<NotesApi>(null);
  const [rightTab, setRightTab] = useState<RightTab>("notes");
  const [mobileTab, setMobileTab] = useState<MobileTab>(readDefaultMobileTab);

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
      <ExamTimer />
      {lesson && (
        <LessonStatusSelect
          value={lesson.status}
          disabled={!canEdit}
          onChange={(status) => update.mutate({ id, input: { status } })}
        />
      )}
    </HierarchyHeader>
  );

  if (error || !lesson || isDesktop === null) {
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
    <ResourcePane lessonId={id} subjectId={lesson.subjectId} onSnip={canEdit ? handleSnip : undefined} />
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
      {isDesktop ? (
        <DesktopWorkspace left={pdfPane} right={notesPane} />
      ) : (
        <div className="flex-1 min-h-0 flex flex-col">
          <div className="h-10 px-2 border-b border-border bg-card flex items-center shrink-0" role="tablist">
            <TabButton active={mobileTab === "pdf"} onClick={() => setMobileTab("pdf")}>
              PDF
            </TabButton>
            <TabButton active={mobileTab === "notes"} onClick={() => setMobileTab("notes")}>
              Notes
            </TabButton>
          </div>
          <div className={cn("flex-1 min-h-0", mobileTab !== "pdf" && "hidden")}>{pdfPane}</div>
          <div className={cn("flex-1 min-h-0", mobileTab !== "notes" && "hidden")}>{notesPane}</div>
        </div>
      )}
    </div>
  );
}

function DesktopWorkspace({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  const layout = useDefaultLayout({ id: "solvedesk-lesson-workspace" });

  return (
    <div className="flex-1 min-h-0">
      <ResizablePanelGroup
        orientation="horizontal"
        defaultLayout={layout.defaultLayout}
        onLayoutChanged={layout.onLayoutChanged}
      >
        <ResizablePanel id="pdf" defaultSize="50" minSize="25" collapsible collapsedSize="0">
          {left}
        </ResizablePanel>
        <ResizableHandle withHandle />
        <ResizablePanel id="notes" defaultSize="50" minSize="30">
          {right}
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  );
}
