"use client";

import React, { useState, useEffect } from "react";
import {
  FileText,
  Bookmark,
  Sigma,
  Plus,
  Trash2,
  Save,
  Sparkles,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { QuestionRecord, FormulaRecord } from "@/lib/store";
import { QuestionStatus } from "@/lib/validations/question";
import { MathPreview } from "./math-preview";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { MarkdownMathEditor } from "./markdown-math-editor";
import {
  useNoteQuery,
  useSaveNoteMutation,
  useSaveLmrMutation,
  useFormulasQuery,
  useSaveFormulaMutation,
  useDeleteFormulaMutation,
} from "@/hooks/use-notes-query";

interface NotesPaneProps {
  paperId: string;
  activeQuestion: QuestionRecord | null;
  onUpdateStatus: (status: QuestionStatus) => void;
}

export function NotesPane({
  paperId,
  activeQuestion,
  onUpdateStatus,
}: NotesPaneProps) {
  const [activeTab, setActiveTab] = useState<"notes" | "lmr" | "formula">(
    "notes"
  );
  const [solutionMarkdown, setSolutionMarkdown] = useState("");
  const [lmrMarkdown, setLmrMarkdown] = useState("");
  const [isSaved, setIsSaved] = useState(true);

  // New formula form
  const [newFormulaOpen, setNewFormulaOpen] = useState(false);
  const [formulaTitle, setFormulaTitle] = useState("");
  const [latexFormula, setLatexFormula] = useState("");
  const [formulaDesc, setFormulaDesc] = useState("");

  const questionId = activeQuestion?.id || "";

  // React Query hooks with Axios
  const { data: noteData, isLoading: noteLoading } = useNoteQuery(
    questionId,
    paperId
  );
  const { data: formulas = [], isLoading: formulasLoading } =
    useFormulasQuery(paperId);

  const saveNoteMutation = useSaveNoteMutation();
  const saveLmrMutation = useSaveLmrMutation();
  const saveFormulaMutation = useSaveFormulaMutation(paperId);
  const deleteFormulaMutation = useDeleteFormulaMutation(paperId);

  // Adjust state during render when question or loaded note data changes (React recommended pattern)
  const [prevSyncKey, setPrevSyncKey] = useState<string>("");
  const currentSyncKey = `${questionId}:${noteData?.solutionMarkdown ?? ""}:${noteData?.lmrMarkdown ?? ""}`;

  if (currentSyncKey !== prevSyncKey) {
    setPrevSyncKey(currentSyncKey);
    setSolutionMarkdown(noteData?.solutionMarkdown || "");
    setLmrMarkdown(noteData?.lmrMarkdown || "");
    setIsSaved(true);
  }

  if (!activeQuestion) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground bg-card">
        <Sparkles className="w-8 h-8 mb-2 opacity-40 text-primary" />
        <h3 className="text-sm font-semibold text-foreground">
          Select a Question
        </h3>
        <p className="text-xs max-w-xs mt-1">
          Pick a question on the left to start writing solutions, LMR notes, or
          formulas.
        </p>
      </div>
    );
  }

  const handleSolutionChange = (text: string) => {
    setSolutionMarkdown(text);
    setIsSaved(false);
  };

  const handleLmrChange = (text: string) => {
    setLmrMarkdown(text);
    setIsSaved(false);
  };

  const handleSaveNotes = async () => {
    if (!activeQuestion) return;
    try {
      await Promise.all([
        saveNoteMutation.mutateAsync({
          questionId: activeQuestion.id,
          paperId,
          solutionMarkdown,
        }),
        saveLmrMutation.mutateAsync({
          questionId: activeQuestion.id,
          paperId,
          lmrMarkdown,
        }),
      ]);
      setIsSaved(true);
    } catch (err) {
      console.error("Failed to save notes:", err);
    }
  };

  const handleAddFormula = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuestion) return;

    try {
      await saveFormulaMutation.mutateAsync({
        paperId,
        questionId: activeQuestion.id,
        title: formulaTitle,
        latexFormula,
        description: formulaDesc,
      });

      setNewFormulaOpen(false);
      setFormulaTitle("");
      setLatexFormula("");
      setFormulaDesc("");
    } catch (err) {
      console.error("Failed to save formula:", err);
    }
  };

  const handleDeleteFormula = async (id: string) => {
    try {
      await deleteFormulaMutation.mutateAsync(id);
    } catch (err) {
      console.error("Failed to delete formula:", err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Question Header & Status Switcher */}
      <div className="h-14 px-4 border-b border-border bg-card flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-extrabold text-base text-primary">
            {activeQuestion.questionNumber}
          </span>
          <span className="text-xs text-muted-foreground font-mono">
            Page {activeQuestion.pageNumber}
          </span>
        </div>

        {/* Status buttons */}
        <div className="flex items-center gap-1.5">
          <Button
            size="xs"
            variant={activeQuestion.status === "doubt" ? "default" : "outline"}
            className={
              activeQuestion.status === "doubt"
                ? "bg-amber-500 hover:bg-amber-600 text-white"
                : ""
            }
            onClick={() => onUpdateStatus("doubt")}
          >
            Mark Doubt
          </Button>
          <Button
            size="xs"
            variant={
              activeQuestion.status === "revision" ? "default" : "outline"
            }
            className={
              activeQuestion.status === "revision"
                ? "bg-purple-500 hover:bg-purple-600 text-white"
                : ""
            }
            onClick={() => onUpdateStatus("revision")}
          >
            Mark Revise
          </Button>
          <Button
            size="xs"
            variant={activeQuestion.status === "solved" ? "default" : "outline"}
            className={
              activeQuestion.status === "solved"
                ? "bg-emerald-500 hover:bg-emerald-600 text-white"
                : ""
            }
            onClick={() => onUpdateStatus("solved")}
          >
            Mark Solved
          </Button>
        </div>
      </div>

      {/* Tabs navigation: Notes vs LMR vs Formulas */}
      <div className="h-10 px-4 border-b border-border bg-muted/20 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab("notes")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "notes"
                ? "bg-background text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-primary" />
            <span>Solution Notes</span>
          </button>

          <button
            onClick={() => setActiveTab("lmr")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "lmr"
                ? "bg-background text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bookmark className="w-3.5 h-3.5 text-amber-500" />
            <span>LMR Cheat Sheet</span>
          </button>

          <button
            onClick={() => setActiveTab("formula")}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-all ${
              activeTab === "formula"
                ? "bg-background text-foreground shadow-xs border border-border"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Sigma className="w-3.5 h-3.5 text-purple-500" />
            <span>Formulas ({formulas.length})</span>
          </button>
        </div>

        {activeTab !== "formula" && (
          <Button
            size="xs"
            variant={isSaved ? "outline" : "default"}
            onClick={handleSaveNotes}
            disabled={
              isSaved ||
              saveNoteMutation.isPending ||
              saveLmrMutation.isPending
            }
            className="gap-1.5 text-xs"
          >
            {saveNoteMutation.isPending || saveLmrMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>
              {saveNoteMutation.isPending || saveLmrMutation.isPending
                ? "Saving..."
                : isSaved
                ? "Saved"
                : "Save Notes"}
            </span>
          </Button>
        )}
      </div>

      {/* Tab Panels */}
      <div className="flex-1 overflow-hidden relative">
        {noteLoading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/50 backdrop-blur-xs">
            <Loader2 className="w-5 h-5 animate-spin text-primary" />
          </div>
        )}

        {/* Tab 1: Solution Notes */}
        {activeTab === "notes" && (
          <div className="h-full">
            <MarkdownMathEditor
              value={solutionMarkdown}
              onChange={handleSolutionChange}
              placeholder="Write the full solution, derivation, approach, and code here... Supports LaTeX math ($...$ or $$...$$) and Markdown."
            />
          </div>
        )}

        {/* Tab 2: LMR (Last Minute Revision) Key Takeaway */}
        {activeTab === "lmr" && (
          <div className="h-full flex flex-col p-4 bg-muted/10 overflow-y-auto">
            <div className="mb-3 p-3 rounded-lg border border-amber-500/20 bg-amber-500/5 text-xs text-amber-600 dark:text-amber-400">
              <span className="font-semibold block mb-0.5">
                💡 Last Minute Revision (LMR) Tip
              </span>
              Write the 1-2 sentence core concept, trick, trap, or edge-case
              that makes or breaks this question during rapid revision before the
              exam.
            </div>
            <div className="flex-1">
              <MarkdownMathEditor
                value={lmrMarkdown}
                onChange={handleLmrChange}
                placeholder="Core takeaway / tricky step / trap to avoid on exam day..."
              />
            </div>
          </div>
        )}

        {/* Tab 3: Formula Sheet */}
        {activeTab === "formula" && (
          <div className="h-full flex flex-col p-4 overflow-y-auto space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-xs text-muted-foreground">
                Pinned formulas and identities for quick review:
              </p>

              <Dialog open={newFormulaOpen} onOpenChange={setNewFormulaOpen}>
                <DialogContent className="sm:max-w-md bg-card">
                  <DialogHeader>
                    <DialogTitle className="text-sm font-bold">
                      Add Formula to Paper
                    </DialogTitle>
                  </DialogHeader>
                  <form onSubmit={handleAddFormula} className="space-y-3 pt-2">
                    <div>
                      <label className="text-xs font-medium block mb-1">
                        Title
                      </label>
                      <Input
                        placeholder="e.g. Master Theorem Case 2"
                        value={formulaTitle}
                        onChange={(e) => setFormulaTitle(e.target.value)}
                        className="text-xs"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium block mb-1">
                        LaTeX Equation
                      </label>
                      <Input
                        placeholder="e.g. T(n) = \Theta(n \log^2 n)"
                        value={latexFormula}
                        onChange={(e) => setLatexFormula(e.target.value)}
                        className="text-xs font-mono"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-xs font-medium block mb-1">
                        Short Description / Condition
                      </label>
                      <Input
                        placeholder="e.g. When driving function has polylog factor"
                        value={formulaDesc}
                        onChange={(e) => setFormulaDesc(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setNewFormulaOpen(false)}
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        size="xs"
                        disabled={saveFormulaMutation.isPending}
                      >
                        {saveFormulaMutation.isPending
                          ? "Pinning..."
                          : "Pin Formula"}
                      </Button>
                    </div>
                  </form>
                </DialogContent>
              </Dialog>
            </div>

            {formulas.length > 0 ? (
              formulas.map((form) => (
                <div
                  key={form.id}
                  className="p-4 rounded-lg border border-border bg-card shadow-xs space-y-2 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      {form.title}
                    </span>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => handleDeleteFormula(form.id)}
                      disabled={deleteFormulaMutation.isPending}
                      className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>

                  <div className="py-2 px-3 rounded bg-muted/40 border border-border/60">
                    <MathPreview content={`$$${form.latexFormula}$$`} />
                  </div>

                  {form.description && (
                    <p className="text-[11px] text-muted-foreground">
                      {form.description}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <EmptyState
                icon={Sigma}
                title="No formulas pinned yet"
                description="Click '+ Add Formula' to pin formulas, identities, and theorems to this exam paper."
                action={
                  <Button size="xs" onClick={() => setNewFormulaOpen(true)}>
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    <span>Pin First Formula</span>
                  </Button>
                }
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
