"use client";

import React, { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Trash2,
  Eye,
  ShieldCheck,
  User as UserIcon,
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
import {
  usePapersInfiniteQuery,
  usePaperSubjectsQuery,
  useDeletePaperMutation,
} from "@/hooks/use-papers-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { PageHeader } from "@/components/common/page-header";
import { SearchFilterBar } from "@/components/common/search-filter-bar";
import { ProgressBar } from "@/components/common/progress-bar";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { PapersSkeleton } from "@/components/common/skeletons";
import { PaperRecord } from "@/lib/store";
import { useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

function PapersContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();

  const userAny = session?.user as Record<string, unknown> | undefined;
  const role = (userAny?.role as string) || "user";
  const isAdmin = role === "admin";

  const [watcherChoice, setWatcherMode] = useState<boolean | null>(null);
  const watcherMode = isAdmin && (watcherChoice ?? searchParams.get("watcher") !== "false");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery.trim());
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [paperToDelete, setPaperToDelete] = useState<PaperRecord | null>(null);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
    isPlaceholderData,
  } = usePapersInfiniteQuery({
    watcherAll: isAdmin ? watcherMode : undefined,
    search: debouncedSearch,
    subject: selectedSubject,
  });

  const papers = data?.pages.flat() ?? [];
  const deleteMutation = useDeletePaperMutation();

  const { data: subjectOptions = [] } = usePaperSubjectsQuery({
    watcherAll: isAdmin ? watcherMode : undefined,
  });
  const subjects = ["All", ...subjectOptions];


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
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Question Papers" },
        ]}
        badge={isAdmin && watcherMode ? "Watcher Active" : "Library"}
      >
        <AddPaperModal />
      </PageHeader>

      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
        {isAdmin && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-foreground">
                    Superuser Watcher Mode
                  </span>
                  <Badge className="bg-amber-500 text-white text-[9px] font-mono uppercase h-4 px-1.5">
                    Admin
                  </Badge>
                </div>
                <span className="text-[11px] text-muted-foreground block">
                  {watcherMode
                    ? "Observing all question papers and progress across all registered student tenants."
                    : "Viewing only your personal administrator workspace."}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-background p-1 rounded-lg border border-border shrink-0 self-start sm:self-center">
              <button
                type="button"
                onClick={() => setWatcherMode(false)}
                className={cn(
                  "px-3 py-1 text-xs rounded-md font-medium transition-all cursor-pointer",
                  !watcherMode
                    ? "bg-primary text-primary-foreground shadow-xs font-semibold"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                My Workspace
              </button>
              <button
                type="button"
                onClick={() => setWatcherMode(true)}
                className={cn(
                  "px-3 py-1 text-xs rounded-md font-medium transition-all cursor-pointer flex items-center gap-1.5",
                  watcherMode
                    ? "bg-amber-500 text-white shadow-xs font-semibold dark:bg-amber-600"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Eye className="w-3.5 h-3.5" />
                All Students (Watcher)
              </button>
            </div>
          </div>
        )}

        {isError && (
          <div className="p-4 rounded-xl border border-destructive/30 bg-destructive/10 flex items-center justify-between text-xs text-destructive shadow-sm">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                {(error as { message?: string } | null)?.message ||
                  "Could not load question papers."}
              </span>
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => refetch()}
              className="gap-1.5 text-xs text-foreground cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </div>
        )}

        <SearchFilterBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          placeholder={
            isAdmin && watcherMode
              ? "Search by paper title, exam, or student name/email..."
              : "Search papers by name or exam..."
          }
          categories={subjects}
          selectedCategory={selectedSubject}
          onCategoryChange={setSelectedSubject}
        />

        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden select-none">
          <div className="overflow-x-auto">
            <table
              aria-busy={isPlaceholderData}
              className={`w-full text-left border-collapse text-xs transition-opacity ${
                isPlaceholderData ? "opacity-50" : ""
              }`}
            >
              <thead>
                <tr className="border-b border-border bg-muted/40 text-muted-foreground font-semibold">
                  <th className="py-3 px-4">Paper Title</th>
                  {isAdmin && watcherMode && (
                    <th className="py-3 px-4">Student / Owner</th>
                  )}
                  <th className="py-3 px-4">Exam / Year</th>
                  <th className="py-3 px-4">Subject</th>
                  <th className="py-3 px-4">Progress</th>
                  <th className="py-3 px-4">Pending Doubts</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {papers.length > 0 ? (
                  papers.map((paper) => (
                    <tr
                      key={paper.id}
                      onClick={() => router.push(`/papers/${paper.id}`)}
                      className="hover:bg-muted/30 cursor-pointer transition-colors group"
                    >
                      <td className="py-4 px-4 font-semibold text-foreground group-hover:text-primary transition-colors">
                        <div className="flex items-center gap-2.5">
                          <FileText className="w-4 h-4 text-primary shrink-0" />
                          <span>{paper.title}</span>
                        </div>
                      </td>

                      {isAdmin && watcherMode && (
                        <td className="py-4 px-4">
                          {paper.userEmail ? (
                            <div className="flex items-center gap-1.5">
                              <UserIcon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                              <div className="truncate max-w-[150px]">
                                <span className="font-medium text-foreground block truncate">
                                  {paper.userName || paper.userEmail.split("@")[0]}
                                </span>
                                <span className="text-[10px] text-muted-foreground block truncate">
                                  {paper.userEmail}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <Badge variant="outline" className="text-[10px] text-muted-foreground font-mono">
                              Starter Template
                            </Badge>
                          )}
                        </td>
                      )}

                      <td className="py-4 px-4">
                        <Badge variant="outline" className="text-[11px] font-mono">
                          {paper.examYear}
                        </Badge>
                      </td>

                      <td className="py-4 px-4 text-muted-foreground">
                        {paper.subject}
                      </td>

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

                      <td className="py-4 px-4 text-right">
                        <div
                          className="flex items-center justify-end gap-1"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => router.push(`/papers/${paper.id}`)}
                            className="text-xs group-hover:text-primary gap-1 font-medium cursor-pointer"
                          >
                            Open
                            <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => setPaperToDelete(paper)}
                            className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors cursor-pointer"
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
                    <td
                      colSpan={isAdmin && watcherMode ? 7 : 6}
                      className="p-8"
                    >
                      <EmptyState
                        icon={FileText}
                        title="No question papers found"
                        description={
                          isAdmin && watcherMode
                            ? "No question papers found matching your watcher search query."
                            : "Try adjusting your search query or subject filter to find papers."
                        }
                        action={
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => {
                              setSearchQuery("");
                              setSelectedSubject("All");
                            }}
                            className="cursor-pointer"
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
          {hasNextPage && !isPlaceholderData && (
            <div className="flex justify-center p-3 border-t border-border">
              <Button
                variant="outline"
                size="xs"
                className="text-xs cursor-pointer"
                disabled={isFetchingNextPage}
                onClick={() => fetchNextPage()}
              >
                {isFetchingNextPage ? "Loading..." : "Load more"}
              </Button>
            </div>
          )}
        </div>
      </div>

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
              className="cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="xs"
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className="cursor-pointer"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Paper"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PapersPage() {
  return (
    <Suspense fallback={<PapersSkeleton />}>
      <PapersContent />
    </Suspense>
  );
}
