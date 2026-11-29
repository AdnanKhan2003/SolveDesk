"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  FileText,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { AddPaperModal } from "@/components/papers/add-paper-modal";
import { usePapersQuery, useDeletePaperMutation } from "@/hooks/use-papers-query";
import { PageHeader } from "@/components/common/page-header";
import { SearchFilterBar } from "@/components/common/search-filter-bar";
import { ProgressBar } from "@/components/common/progress-bar";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { PapersSkeleton } from "@/components/common/skeletons";
import { Skeleton } from "@/components/ui/skeleton";
import { PaperRecord } from "@/lib/store";

export default function PapersPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [paperToDelete, setPaperToDelete] = useState<PaperRecord | null>(null);

  const { data: papers = [], isLoading, isError, error, refetch } = usePapersQuery();
  const deleteMutation = useDeletePaperMutation();

  const subjects = [
    "All",
    ...Array.from(new Set(papers.map((p) => p.subject))),
  ];

  const filteredPapers = papers.filter((paper) => {
    const matchesSearch =
      paper.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      paper.examYear.toLowerCase().includes(searchQuery.toLowerCase()) ||
      paper.subject.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSubject =
      selectedSubject === "All" || paper.subject === selectedSubject;
    return matchesSearch && matchesSubject;
  });

  const handleConfirmDelete = async () => {
    if (!paperToDelete) return;
    try {
      await deleteMutation.mutateAsync(paperToDelete.id);
      setPaperToDelete(null);
    } catch (err) {
      console.error("Failed to delete paper:", err);
    }
  };

  if (isLoading) {
    return <PapersSkeleton />;
  }

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Reusable Page Header with Breadcrumbs */}
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Question Papers" },
        ]}
        badge="Library"
      >
        <AddPaperModal />
      </PageHeader>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* Error State Banner */}
        {isError && (
          <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-center justify-between text-xs text-destructive shadow-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {(error as any)?.message ||
                  "Unable to connect to server. Showing cached papers if available."}
              </span>
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => refetch()}
              className="gap-1.5 text-xs text-foreground"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </div>
        )}

        {/* Reusable Search & Filter Bar */}
        <SearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder="Search papers by name or exam..."
          categories={subjects}
          selectedCategory={selectedSubject}
          onCategoryChange={setSelectedSubject}
        />

        {/* Papers Table */}
        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden select-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Paper Title</th>
                  <th className="py-3 px-4">Exam / Year</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4">Pending Doubts</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {isLoading ? (
                  // Loading Skeleton Rows
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={idx} className="animate-pulse">
                      <td className="py-4 px-4">
                        <div className="h-4 bg-muted rounded w-48" />
                      </td>
                      <td className="py-4 px-4">
                        <div className="h-4 bg-muted rounded w-20" />
                      </td>
                      <td className="py-4 px-4">
                        <div className="h-4 bg-muted rounded w-28" />
                      </td>
                      <td className="py-4 px-4">
                        <div className="h-3 bg-muted rounded w-32" />
                      </td>
                      <td className="py-4 px-4">
                        <div className="h-4 bg-muted rounded w-16" />
                      </td>
                      <td className="py-4 px-4 text-right">
                        <div className="h-4 bg-muted rounded w-24 ml-auto" />
                      </td>
                    </tr>
                  ))
                ) : filteredPapers.length > 0 ? (
                  filteredPapers.map((paper) => (
                    <tr
                      key={paper.id}
                      onClick={() => router.push(`/papers/${paper.id}`)}
                      className="hover:bg-muted/30 cursor-pointer transition-colors group"
                    >
                      {/* Title */}
                      <td className="py-4 px-4 font-semibold text-foreground group-hover:text-primary transition-colors">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-primary shrink-0" />
                          <span>{paper.title}</span>
                        </div>
                      </td>

                      {/* Exam / Year */}
                      <td className="py-4 px-4">
                        <Badge variant="outline" className="text-[11px] font-mono">
                          {paper.examYear}
                        </Badge>
                      </td>

                      {/* Subject */}
                      <td className="py-4 px-4 text-muted-foreground">
                        {paper.subject}
                      </td>

                      {/* Progress Bar (Reusable) */}
                      <td className="py-4 px-4">
                        <div className="w-36">
                          <ProgressBar
                            value={paper.solvedCount}
                            total={paper.totalQuestions}
                            showLabel
                            size="xs"
                          />
                        </div>
                      </td>

                      {/* Doubts and Revision (Reusable StatusBadge) */}
                      <td className="py-4 px-4">
                        <div className="flex items-center gap-2">
                          {paper.doubtCount > 0 ? (
                            <StatusBadge status="doubt" size="xs" />
                          ) : (
                            <span className="text-[11px] text-muted-foreground">
                              None
                            </span>
                          )}

                          {paper.revisionCount > 0 && (
                            <StatusBadge status="revision" size="xs" />
                          )}
                        </div>
                      </td>

                      {/* Action */}
                      <td className="py-4 px-4 text-right">
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => router.push(`/papers/${paper.id}`)}
                            className="text-xs group-hover:text-primary gap-1 font-medium"
                          >
                            Open
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setPaperToDelete(paper)}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                            title="Delete paper"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="p-8">
                      <EmptyState
                        icon={FileText}
                        title="No question papers found"
                        description="Try adjusting your search query or subject filter to find papers."
                        action={
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setSearchQuery("");
                              setSelectedSubject("All");
                            }}
                          >
                            Reset Filters
                          </Button>
                        }
                      />
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Dialog
        open={!!paperToDelete}
        onOpenChange={(isOpen) => !isOpen && setPaperToDelete(null)}
      >
        <DialogContent className="sm:max-w-md bg-card">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-foreground">
              Delete Question Paper?
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground pt-1">
              Are you sure you want to delete{" "}
              <strong className="text-foreground">
                {paperToDelete?.title}
              </strong>
              ? All questions, solution notes, and pinned formulas linked to this
              paper will be permanently removed.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="flex justify-end gap-2 pt-3">
            <Button
              variant="outline"
              size="xs"
              onClick={() => setPaperToDelete(null)}
              disabled={deleteMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="xs"
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Paper"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
