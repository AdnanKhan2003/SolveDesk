"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { toast } from "sonner";
import { Download, FileCode2, FileJson, FileType } from "lucide-react";
import { exportSubjectBackup } from "@/lib/export-backup";
import { exportSubjectToDocx } from "@/lib/export-word";
import { exportSubjectToPdf } from "@/lib/export-pdf";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  FileText,
  Bookmark,
  Sigma,
  GraduationCap,
  Save,
  Plus,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  ChevronDown,
  ChevronRight,
} from "@/components/icons/animated-icons";
import { PaperRecord, SubjectNoteRecord } from "@/lib/store";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { SubjectWorkspaceSkeleton } from "@/components/common/skeletons";
import { useUnsavedChangesGuard } from "@/components/common/unsaved-changes-guard";
import { usePageTitle } from "@/hooks/use-page-title";
import { ProgressBar } from "@/components/common/progress-bar";
import { MarkdownMathEditor } from "@/components/workspace/markdown-math-editor";
import { MathPreview } from "@/components/workspace/math-preview";
import { FormulaEditorFields } from "@/components/workspace/formula-editor-fields";
import { SubjectRevisionModal } from "@/components/workspace/subject-revision-modal";
import { AddPaperModal } from "@/components/papers/add-paper-modal";
import {
  DeletePaperDialog,
  EditPaperDialog,
} from "@/components/papers/paper-actions-dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useCourseQuery } from "@/hooks/use-courses-query";
import {
  useSubjectQuery,
  useUpdateSubjectMutation,
  useSubjectNotesQuery,
  useCreateSubjectNoteMutation,
  useUpdateSubjectNoteMutation,
  useDeleteSubjectNoteMutation,
} from "@/hooks/use-subjects-query";
import { usePapersQuery } from "@/hooks/use-papers-query";
import {
  useSubjectFormulasQuery,
  useSaveFormulaMutation,
  useDeleteFormulaMutation,
} from "@/hooks/use-notes-query";
import { cn } from "@/lib/utils";

type SubjectTab = "notes" | "lmr" | "formulas" | "exam-prep";

export default function SubjectWorkspacePage() {
  const params = useParams<{ id: string }>();
  const subjectId = params?.id || "";

  const { data: subject, isLoading } = useSubjectQuery(subjectId);
  usePageTitle(subject?.name || "Subject Workspace");
  const { data: course } = useCourseQuery(subject?.courseId || "");
  const updateSubject = useUpdateSubjectMutation(subjectId);

  const { data: papers = [], isLoading: papersLoading } = usePapersQuery({
    subjectId,
  });
  const { data: formulas = [], isLoading: formulasLoading } =
    useSubjectFormulasQuery(subjectId);
  const saveFormula = useSaveFormulaMutation(subjectId);
  const deleteFormula = useDeleteFormulaMutation(subjectId);

  const { data: topicNotes = [] } = useSubjectNotesQuery(subjectId);
  const createTopicNote = useCreateSubjectNoteMutation(subjectId);
  const updateTopicNote = useUpdateSubjectNoteMutation(subjectId);
  const deleteTopicNote = useDeleteSubjectNoteMutation(subjectId);

  const [activeTab, setActiveTab] = useState<SubjectTab>("notes");
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [topicContent, setTopicContent] = useState("");
  const [topicSaved, setTopicSaved] = useState(true);
  const [prevTopicSyncKey, setPrevTopicSyncKey] = useState("");

  // New / rename unit & sub-topic modal state
  const [topicModalOpen, setTopicModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<SubjectNoteRecord | null>(null);
  const [newUnitName, setNewUnitName] = useState("Unit 1");
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});

  const [notesMarkdown, setNotesMarkdown] = useState("");
  const [lmrMarkdown, setLmrMarkdown] = useState("");
  const [isSaved, setIsSaved] = useState(true);
  const [prevSyncKey, setPrevSyncKey] = useState("");
  const hasUnsavedDraft = !isSaved || !topicSaved;
  const { confirmAction, guardDialog } = useUnsavedChangesGuard(hasUnsavedDraft);

  const activeTopic =
    topicNotes.find((t) => t.id === selectedTopicId) ?? topicNotes[0] ?? null;

  const topicSyncKey = `${activeTopic?.id || ""}:${
    activeTopic?.contentMarkdown || ""
  }`;
  if (activeTopic && topicSyncKey !== prevTopicSyncKey) {
    setPrevTopicSyncKey(topicSyncKey);
    setTopicContent(activeTopic.contentMarkdown || "");
    setTopicSaved(true);
  }

  // New formula modal state
  const [formulaOpen, setFormulaOpen] = useState(false);
  const [formulaTitle, setFormulaTitle] = useState("");
  const [latexFormula, setLatexFormula] = useState("");
  const [formulaDesc, setFormulaDesc] = useState("");
  const [editingPaper, setEditingPaper] = useState<PaperRecord | null>(null);
  const [paperToDelete, setPaperToDelete] = useState<PaperRecord | null>(null);

  const syncKey = `${subject?.id || ""}:${subject?.notesMarkdown || ""}:${
    subject?.lmrMarkdown || ""
  }`;
  if (subject && syncKey !== prevSyncKey) {
    setPrevSyncKey(syncKey);
    setNotesMarkdown(subject.notesMarkdown || "");
    setLmrMarkdown(subject.lmrMarkdown || "");
    setIsSaved(true);
  }

  const handleSaveContent = async () => {
    try {
      if (activeTab === "notes" && activeTopic) {
        await updateTopicNote.mutateAsync({
          noteId: activeTopic.id,
          data: { contentMarkdown: topicContent },
        });
        setTopicSaved(true);
        toast.success(`Saved "${activeTopic.title}"`);
        return;
      }
      await updateSubject.mutateAsync({
        notesMarkdown,
        lmrMarkdown,
      });
      setIsSaved(true);
      toast.success(
        activeTab === "lmr" ? "Last Minute Notes saved" : "Subject notes saved"
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save notes");
    }
  };

  const handleCancelContent = () => {
    if (activeTab === "notes" && activeTopic) {
      setTopicContent(activeTopic.contentMarkdown || "");
      setTopicSaved(true);
      return;
    }
    if (subject) {
      setNotesMarkdown(subject.notesMarkdown || "");
      setLmrMarkdown(subject.lmrMarkdown || "");
      setIsSaved(true);
    }
  };

  const unitGroups = React.useMemo(() => {
    const map = new Map<string, SubjectNoteRecord[]>();
    for (const note of topicNotes) {
      const unit = note.unitName?.trim() || "General";
      const list = map.get(unit) || [];
      list.push(note);
      map.set(unit, list);
    }
    return Array.from(map.entries()).map(([unitName, items]) => ({
      unitName,
      items,
    }));
  }, [topicNotes]);

  const openNewTopicModal = (presetUnit?: string) => {
    setEditingTopic(null);
    setNewUnitName(
      presetUnit ||
        unitGroups[unitGroups.length - 1]?.unitName ||
        "Unit 1"
    );
    setNewTopicTitle("");
    setTopicModalOpen(true);
  };

  const openRenameTopicModal = (topic: SubjectNoteRecord) => {
    setEditingTopic(topic);
    setNewUnitName(topic.unitName || "General");
    setNewTopicTitle(topic.title);
    setTopicModalOpen(true);
  };

  const handleSaveTopicModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const unit = newUnitName.trim() || "General";
    try {
      if (editingTopic) {
        await updateTopicNote.mutateAsync({
          noteId: editingTopic.id,
          data: { unitName: unit, title: newTopicTitle.trim() },
        });
        toast.success(`Updated "${newTopicTitle.trim()}"`);
      } else {
        const created = await createTopicNote.mutateAsync({
          unitName: unit,
          title: newTopicTitle.trim(),
          contentMarkdown: "",
        });
        if (created) {
          setSelectedTopicId(created.id);
          setCollapsedUnits((prev) => ({ ...prev, [unit]: false }));
        }
        toast.success(`Created "${newTopicTitle.trim()}" in ${unit}`);
      }
      setNewTopicTitle("");
      setEditingTopic(null);
      setTopicModalOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save sub-topic"
      );
    }
  };

  const handleAddFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formulaTitle.trim() || !latexFormula.trim()) return;
    try {
      await saveFormula.mutateAsync({
        subjectId,
        title: formulaTitle.trim(),
        latexFormula: latexFormula.trim(),
        description: formulaDesc.trim(),
      });
      toast.success(`Added formula "${formulaTitle.trim()}"`);
      setFormulaTitle("");
      setLatexFormula("");
      setFormulaDesc("");
      setFormulaOpen(false);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save formula"
      );
    }
  };

  if (isLoading) {
    return <SubjectWorkspaceSkeleton />;
  }

  if (!subject) {
    return (
      <div className="flex items-center justify-center h-full p-6">
        <EmptyState
          icon={GraduationCap}
          title="Subject Not Found"
          description="This subject does not exist or you do not have permission to view it."
          action={
            <Link href="/courses">
              <Button size="sm">Back to Courses</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader
        title={[
          { label: "Courses", href: "/courses" },
          ...(course
            ? [{ label: course.title, href: `/courses/${course.id}` }]
            : []),
          { label: subject.name },
        ]}
        badge={subject.code || undefined}
      />

      {/* 4-Tab Bar + Contextual Actions */}
      <div className="min-h-11 px-3 sm:px-4 py-1.5 border-b border-border bg-muted/20 flex items-center justify-between gap-2 shrink-0 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
        <button
          type="button"
          onClick={() => setActiveTab("notes")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all shrink-0 cursor-pointer",
            activeTab === "notes"
              ? "bg-background text-foreground shadow-xs border border-border"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <FileText className="w-3.5 h-3.5 text-primary" />
          <span>Notes</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("lmr")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all shrink-0 cursor-pointer",
            activeTab === "lmr"
              ? "bg-background text-foreground shadow-xs border border-border"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Bookmark className="w-3.5 h-3.5 text-amber-500" />
          <span className="hidden sm:inline">Last Minute Notes</span>
          <span className="sm:hidden">LMR</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("formulas")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all shrink-0 cursor-pointer",
            activeTab === "formulas"
              ? "bg-background text-foreground shadow-xs border border-border"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <Sigma className="w-3.5 h-3.5 text-purple-500" />
          <span>Formulas ({formulas.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("exam-prep")}
          className={cn(
            "flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all shrink-0 cursor-pointer",
            activeTab === "exam-prep"
              ? "bg-background text-foreground shadow-xs border border-border"
              : "text-muted-foreground hover:text-foreground"
          )}
        >
          <GraduationCap className="w-3.5 h-3.5 text-emerald-500" />
          <span className="hidden sm:inline">
            Exam Preparation ({papers.length})
          </span>
          <span className="sm:hidden">Exams ({papers.length})</span>
        </button>
        </div>

        {/* Contextual Page Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  size="xs"
                  variant="outline"
                  className="gap-1 text-xs h-7 px-2 cursor-pointer"
                  title="Export Subject Backup (.md / .json)"
                />
              }
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Export</span>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={async () => {
                  try {
                    const filename = await exportSubjectToPdf({
                      subjectName: subject.name,
                      subjectCode: subject.code,
                      courseTitle: course?.title,
                      notesMarkdown,
                      lmrMarkdown,
                      topicNotes,
                      formulas,
                      papers,
                    });
                    toast.success(`Exported ${filename}`);
                  } catch (err) {
                    console.error("Subject PDF export failed:", err);
                    toast.error("Failed to export PDF");
                  }
                }}
              >
                <FileText className="w-3.5 h-3.5 text-rose-500" />
                <span>PDF Document (.pdf)</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={async () => {
                  try {
                    const filename = await exportSubjectToDocx({
                      subjectName: subject.name,
                      subjectCode: subject.code,
                      courseTitle: course?.title,
                      notesMarkdown,
                      lmrMarkdown,
                      topicNotes,
                      formulas,
                      papers,
                    });
                    toast.success(`Exported ${filename}`);
                  } catch (err) {
                    console.error("Subject Word export failed:", err);
                    toast.error("Failed to export Word document");
                  }
                }}
              >
                <FileType className="w-3.5 h-3.5 text-blue-500" />
                <span>Word Document (.docx)</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={() => {
                  const filename = exportSubjectBackup(
                    {
                      subjectName: subject.name,
                      subjectCode: subject.code,
                      courseTitle: course?.title,
                      notesMarkdown,
                      lmrMarkdown,
                      topicNotes,
                      formulas,
                      papers,
                    },
                    "md"
                  );
                  toast.success(`Exported ${filename}`);
                }}
              >
                <FileCode2 className="w-3.5 h-3.5" />
                <span>Markdown (.md)</span>
              </DropdownMenuItem>
              <DropdownMenuItem
                className="cursor-pointer text-xs"
                onClick={() => {
                  const filename = exportSubjectBackup(
                    {
                      subjectName: subject.name,
                      subjectCode: subject.code,
                      courseTitle: course?.title,
                      notesMarkdown,
                      lmrMarkdown,
                      topicNotes,
                      formulas,
                      papers,
                    },
                    "json"
                  );
                  toast.success(`Exported ${filename}`);
                }}
              >
                <FileJson className="w-3.5 h-3.5" />
                <span>JSON Backup (.json)</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <SubjectRevisionModal
            subjectName={subject.name}
            subjectCode={subject.code}
            courseTitle={course?.title}
            generalNotesMarkdown={notesMarkdown}
            lmrMarkdown={lmrMarkdown}
            topicNotes={topicNotes}
            formulas={formulas}
          />
          {(activeTab === "notes" || activeTab === "lmr") && (
            <>
              {activeTab === "notes" && (
                <Button
                  size="xs"
                  variant="outline"
                  onClick={() => openNewTopicModal()}
                  className="gap-1 text-xs h-7 px-2 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Sub-topic</span>
                </Button>
              )}
              {(activeTab === "notes" && activeTopic ? !topicSaved : !isSaved) && (
                <Button
                  type="button"
                  size="xs"
                  variant="ghost"
                  onClick={handleCancelContent}
                  disabled={updateSubject.isPending || updateTopicNote.isPending}
                  className="text-xs text-muted-foreground hover:text-foreground h-7 px-2 cursor-pointer"
                >
                  Cancel
                </Button>
              )}
              <Button
                size="xs"
                variant={
                  (activeTab === "notes" && activeTopic ? topicSaved : isSaved)
                    ? "outline"
                    : "default"
                }
                onClick={handleSaveContent}
                disabled={
                  (activeTab === "notes" && activeTopic ? topicSaved : isSaved) ||
                  updateSubject.isPending ||
                  updateTopicNote.isPending
                }
                className="gap-1.5 text-xs h-7 px-2.5 cursor-pointer"
              >
                {updateSubject.isPending || updateTopicNote.isPending ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Save className="w-3.5 h-3.5" />
                )}
                <span className="hidden xs:inline">
                  {updateSubject.isPending || updateTopicNote.isPending
                    ? "Saving..."
                    : (activeTab === "notes" && activeTopic ? topicSaved : isSaved)
                    ? "Saved"
                    : "Save"}
                </span>
              </Button>
            </>
          )}
          {activeTab === "formulas" && (
            <Button
              size="xs"
              onClick={() => setFormulaOpen(true)}
              className="gap-1.5 text-xs font-semibold h-7 px-2.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Add Formula</span>
            </Button>
          )}
          {activeTab === "exam-prep" && (
            <AddPaperModal
              defaultSubjectId={subject.id}
              defaultSubjectName={subject.name}
            />
          )}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === "notes" && (
          <div className="h-full flex flex-col md:flex-row overflow-hidden">
            {/* Unit -> Sub-topic Hierarchy Sidebar (Desktop) & Horizontal Strip (Mobile) */}
            <aside className="md:w-64 border-b md:border-b-0 md:border-r border-border bg-card/40 shrink-0 flex flex-row md:flex-col items-center md:items-stretch gap-1.5 p-2 overflow-x-auto md:overflow-y-auto scrollbar-none">
              <div className="hidden md:flex items-center justify-between px-2 py-1 text-[10px] font-mono uppercase tracking-wider text-muted-foreground">
                <span>Units ({unitGroups.length})</span>
                <button
                  type="button"
                  onClick={() => openNewTopicModal("Unit " + (unitGroups.length + 1))}
                  className="text-primary hover:underline font-semibold cursor-pointer"
                >
                  + Add Unit
                </button>
              </div>

              {topicNotes.length === 0 ? (
                <div className="flex items-center md:flex-col md:items-start gap-2 px-2 py-1 text-[11px] text-muted-foreground">
                  <span className="whitespace-nowrap">General Notes</span>
                  <button
                    type="button"
                    onClick={() => openNewTopicModal("Unit 1")}
                    className="text-[11px] text-primary hover:underline font-medium whitespace-nowrap cursor-pointer"
                  >
                    + Create Unit &amp; Sub-topic
                  </button>
                </div>
              ) : (
                <div className="flex flex-row md:flex-col gap-2 w-full">
                  {unitGroups.map((group) => {
                    const isCollapsed = !!collapsedUnits[group.unitName];
                    return (
                      <div key={group.unitName} className="space-y-1 shrink-0 md:shrink">
                        {/* Unit Header Row */}
                        <div className="hidden md:flex items-center justify-between gap-1 px-1.5 py-1 rounded-md hover:bg-muted/50 group/unit">
                          <button
                            type="button"
                            onClick={() =>
                              setCollapsedUnits((prev) => ({
                                ...prev,
                                [group.unitName]: !prev[group.unitName],
                              }))
                            }
                            className="flex items-center gap-1.5 text-[11px] font-bold text-foreground/90 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            {isCollapsed ? (
                              <ChevronRight className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                            )}
                            <span className="truncate">{group.unitName}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openNewTopicModal(group.unitName)}
                            className="p-0.5 rounded text-muted-foreground hover:text-primary hover:bg-primary/10 cursor-pointer shrink-0"
                            title={`Add sub-topic in ${group.unitName}`}
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Child Sub-topics */}
                        {!isCollapsed && (
                          <div className="flex flex-row md:flex-col gap-1 md:pl-3 md:ml-2 md:border-l md:border-border/70">
                            {group.items.map((topic) => {
                              const isSelected = activeTopic?.id === topic.id;
                              return (
                                <div
                                  key={topic.id}
                                  onClick={() => {
                                    if (topic.id !== activeTopic?.id) {
                                      confirmAction(() =>
                                        setSelectedTopicId(topic.id)
                                      );
                                    }
                                  }}
                                  className={cn(
                                    "flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors shrink-0 group",
                                    isSelected
                                      ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                                  )}
                                >
                                  <span className="truncate max-w-[140px] md:max-w-none">
                                    <span className="md:hidden text-[10px] opacity-75 mr-1">
                                      {group.unitName}:
                                    </span>
                                    {topic.title}
                                  </span>
                                  <div className="flex items-center gap-0.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        openRenameTopicModal(topic);
                                      }}
                                      className={cn(
                                        "p-0.5 rounded opacity-70 hover:opacity-100 cursor-pointer",
                                        isSelected
                                          ? "hover:bg-primary-foreground/20"
                                          : "hover:text-foreground"
                                      )}
                                      title="Edit unit or sub-topic"
                                    >
                                      <Pencil className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={async (e) => {
                                        e.stopPropagation();
                                        try {
                                          await deleteTopicNote.mutateAsync(topic.id);
                                          if (selectedTopicId === topic.id) {
                                            setSelectedTopicId(null);
                                          }
                                          toast.success(`Deleted "${topic.title}"`);
                                        } catch (err) {
                                          toast.error(
                                            err instanceof Error
                                              ? err.message
                                              : "Failed to delete sub-topic"
                                          );
                                        }
                                      }}
                                      className={cn(
                                        "p-0.5 rounded opacity-70 hover:opacity-100 cursor-pointer",
                                        isSelected
                                          ? "hover:bg-primary-foreground/20"
                                          : "hover:text-destructive"
                                      )}
                                      title="Delete sub-topic"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Active Topic Editor (or General Subject Notes fallback) */}
            <div className="flex-1 h-full overflow-hidden flex flex-col">
              {activeTopic ? (
                <MarkdownMathEditor
                  value={topicContent}
                  onChange={(val) => {
                    setTopicContent(val);
                    setTopicSaved(false);
                  }}
                  exportTitle={`${subject.name} - ${activeTopic.title}`}
                  exportSubtitle={activeTopic.unitName || "General"}
                  placeholder={`Write notes for "${activeTopic.title}" using Markdown & LaTeX ($...$ or $$...$$)...`}
                  helperText={`${activeTopic.unitName || "General"} › ${activeTopic.title} • Rich & Markdown`}
                />
              ) : (
                <MarkdownMathEditor
                  value={notesMarkdown}
                  onChange={(val) => {
                    setNotesMarkdown(val);
                    setIsSaved(false);
                  }}
                  exportTitle={`${subject.name} - Notes`}
                  exportSubtitle={course?.title}
                  placeholder={`Write structured study notes for ${subject.name} using Markdown & LaTeX ($...$ or $$...$$)...`}
                  helperText="Subject Notes • Rich & Markdown"
                />
              )}
            </div>
          </div>
        )}

        {activeTab === "lmr" && (
          <MarkdownMathEditor
            value={lmrMarkdown}
            onChange={(val) => {
              setLmrMarkdown(val);
              setIsSaved(false);
            }}
            exportTitle={`${subject.name} - Last Minute Notes`}
            exportSubtitle={course?.title}
            placeholder={`Write last-minute revision (LMR) key takeaways, traps, and shortcuts for ${subject.name}...`}
            helperText="Last Minute Revision (LMR) • High-yield summary"
          />
        )}

        {activeTab === "formulas" && (
          <div className="h-full overflow-auto px-3 sm:px-4 py-4 sm:py-6 max-w-6xl w-full">
            {formulasLoading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : formulas.length === 0 ? (
              <EmptyState
                icon={Sigma}
                title="No Formulas Added Yet"
                description="Add subject formulas directly here, or pin formulas inside this subject's Exam Papers—they will automatically appear here too."
                action={
                  <Button
                    size="sm"
                    onClick={() => setFormulaOpen(true)}
                    className="gap-1.5 text-xs font-semibold cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add First Formula
                  </Button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {formulas.map((f) => (
                  <div
                    key={f.id}
                    className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-2.5 flex flex-col justify-between"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-xs font-bold text-foreground">
                          {f.title}
                        </h4>
                        {f.paperId && (
                          <Badge
                            variant="outline"
                            className="text-[10px] font-mono mt-1 h-4 px-1.5"
                          >
                            From Exam Paper
                          </Badge>
                        )}
                      </div>
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        onClick={async () => {
                          try {
                            await deleteFormula.mutateAsync(f.id);
                            toast.success(`Deleted formula "${f.title}"`);
                          } catch (err) {
                            toast.error(
                              err instanceof Error
                                ? err.message
                                : "Failed to delete formula"
                            );
                          }
                        }}
                        className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>

                    <div className="p-3 rounded-lg bg-muted/30 border border-border/60 overflow-x-auto">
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
            )}
          </div>
        )}

        {activeTab === "exam-prep" && (
          <div className="h-full overflow-auto px-3 sm:px-4 py-4 sm:py-6 max-w-6xl w-full">
            {papersLoading ? (
              <div className="flex justify-center py-16">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : papers.length === 0 ? (
              <EmptyState
                icon={GraduationCap}
                title="No Exam Papers Linked Yet"
                description={`Add a PYQ, university paper, or mock test for ${subject.name} to solve questions with PDF viewing, LMR notes, and formulas.`}
                action={
                  <AddPaperModal
                    defaultSubjectId={subject.id}
                    defaultSubjectName={subject.name}
                  />
                }
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {papers.map((paper) => (
                  <div
                    key={paper.id}
                    className="p-4 sm:p-5 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-all flex flex-col justify-between gap-3 group"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link
                            href={`/papers/${paper.id}`}
                            className="text-sm font-bold text-foreground group-hover:text-primary transition-colors block truncate"
                          >
                            {paper.title}
                          </Link>
                          <div className="flex items-center gap-1.5 mt-1">
                            <Badge
                              variant="outline"
                              className="text-[10px] font-mono h-4 px-1.5"
                            >
                              {paper.examYear}
                            </Badge>
                            {paper.totalQuestions > 0 && (
                              <span className="text-[11px] text-muted-foreground">
                                {paper.totalQuestions} Questions
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setEditingPaper(paper)}
                            className="h-7 w-7 text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
                            title="Edit paper"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setPaperToDelete(paper)}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 cursor-pointer"
                            title="Delete paper"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </div>

                      <ProgressBar
                        value={paper.solvedCount}
                        total={paper.totalQuestions}
                        showLabel
                        size="xs"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-border/60">
                      <span className="text-[11px] text-muted-foreground truncate">
                        {paper.pdfUrl ? "PDF Linked" : "Notes & Workspace"}
                      </span>
                      <Link href={`/papers/${paper.id}`}>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-xs font-semibold gap-1 group-hover:text-primary cursor-pointer"
                        >
                          <span>Open Workspace</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Add Formula Modal */}
      <Dialog open={formulaOpen} onOpenChange={setFormulaOpen}>
        <DialogContent className="sm:max-w-md bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              Add Formula to {subject.name}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAddFormula} className="space-y-4 pt-2">
            <FormulaEditorFields
              title={formulaTitle}
              onTitleChange={setFormulaTitle}
              latexFormula={latexFormula}
              onLatexFormulaChange={setLatexFormula}
              description={formulaDesc}
              onDescriptionChange={setFormulaDesc}
            />

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setFormulaOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={saveFormula.isPending}
                className="text-xs font-semibold"
              >
                {saveFormula.isPending ? "Saving..." : "Save Formula"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* New / Rename Topic Modal */}
      <Dialog open={topicModalOpen} onOpenChange={setTopicModalOpen}>
        <DialogContent className="sm:max-w-md bg-card max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold">
              {editingTopic
                ? "Edit Unit & Sub-topic"
                : `New Unit / Sub-topic in ${subject.name}`}
            </DialogTitle>
          </DialogHeader>

          <form onSubmit={handleSaveTopicModal} className="space-y-4 pt-2">
            <div className="space-y-1.5">
              <label className="text-xs font-medium block">
                Unit Name
              </label>
              <Input
                value={newUnitName}
                onChange={(e) => setNewUnitName(e.target.value)}
                placeholder="e.g. Unit 1: Process Management"
                required
                className="text-xs"
              />
              {unitGroups.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-0.5">
                  {unitGroups.map((g) => (
                    <button
                      key={g.unitName}
                      type="button"
                      onClick={() => setNewUnitName(g.unitName)}
                      className={cn(
                        "text-[10px] px-2 py-0.5 rounded border transition-colors cursor-pointer",
                        newUnitName === g.unitName
                          ? "bg-primary text-primary-foreground border-primary font-semibold"
                          : "bg-muted/40 text-muted-foreground border-border hover:text-foreground"
                      )}
                    >
                      {g.unitName}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-medium block mb-1">
                Sub-topic Title
              </label>
              <Input
                value={newTopicTitle}
                onChange={(e) => setNewTopicTitle(e.target.value)}
                placeholder="e.g. Deadlocks, Paging, CPU Scheduling"
                required
                className="text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setTopicModalOpen(false)}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={createTopicNote.isPending || updateTopicNote.isPending}
                className="text-xs font-semibold"
              >
                {createTopicNote.isPending || updateTopicNote.isPending
                  ? "Saving..."
                  : editingTopic
                  ? "Save Changes"
                  : "Create Sub-topic"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <EditPaperDialog
        paper={editingPaper}
        onOpenChange={(isOpen) => !isOpen && setEditingPaper(null)}
        hideSubjectLink
      />
      <DeletePaperDialog
        paper={paperToDelete}
        onOpenChange={(isOpen) => !isOpen && setPaperToDelete(null)}
      />

      {guardDialog}
    </div>
  );
}
