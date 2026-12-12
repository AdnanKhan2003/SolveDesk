"use client";

import React, { useState, Suspense } from "react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";
import {
  FileText,
  ArrowRight,
  RefreshCw,
  AlertCircle,
  Trash2,
  Eye,
  ShieldCheck,
  UserCheck,
  User as UserIcon,
} from "@/components/icons/animated-icons";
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
import { useCoursesQuery } from "@/hooks/use-courses-query";
import { useSubjectsQuery } from "@/hooks/use-subjects-query";
import { PageHeader } from "@/components/common/page-header";
import { SearchFilterBar } from "@/components/common/search-filter-bar";
import { ProgressBar } from "@/components/common/progress-bar";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState } from "@/components/common/empty-state";
import { PapersSkeleton } from "@/components/common/skeletons";
import { PaperRecord } from "@/lib/store";
import { useSession } from "@/lib/auth-client";
import { usePageTitle } from "@/hooks/use-page-title";
import { cn } from "@/lib/utils";

function PapersContent() {
  usePageTitle("Question Papers");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: session } = useSession();

  const userAny = session?.user as Record<string, unknown> | undefined;
  const role = (userAny?.role as string) || "user";
  const isAdmin = role === "admin";

  const initialWatcher = searchParams.get("watcher") === "true";
  const [watcherMode, setWatcherMode] = useState<boolean>(
    isAdmin ? (initialWatcher || true) : false
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("All");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "has-pdf" | "doubts" | "revision"
  >("all");
  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [paperToDelete, setPaperToDelete] = useState<PaperRecord | null>(null);

  const { data: courses = [] } = useCoursesQuery();
  const { data: allSubjects = [] } = useSubjectsQuery();

  const {
    data: papers = [],
    isLoading,
    isError,
    error,
    refetch,
  } = usePapersQuery({
    watcherAll: isAdmin ? watcherMode : undefined,
    search: searchQuery,
    subject: selectedSubject,
  });

  const deleteMutation = useDeletePaperMutation();

  const subjects = [
    "All",
    ...Array.from(new Set(papers.map((p) => p.subject))),
  ];

  const courseSubjectIds =
    selectedCourseId === "all"
      ? null
      : new Set(
          allSubjects
            .filter((s) => s.courseId === selectedCourseId)
            .map((s) => s.id)
        );

  const filteredPapers = papers.filter((paper) => {
    const matchesSearch =
      paper.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      paper.examYear.toLowerCase().includes(searchQuery.toLowerCase()) ||
      paper.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (paper.userEmail && paper.userEmail.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (paper.userName && paper.userName.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesSubject =
      selectedSubject === "All" || paper.subject === selectedSubject;
    const matchesStatus =
      statusFilter === "all" ||
      (statusFilter === "has-pdf" && Boolean(paper.pdfUrl)) ||
      (statusFilter === "doubts" && (paper.doubtCount || 0) > 0) ||
      (statusFilter === "revision" && (paper.revisionCount || 0) > 0);
    const matchesCourse =
      !courseSubjectIds ||
      (paper.subjectId ? courseSubjectIds.has(paper.subjectId) : false);
    return matchesSearch && matchesSubject && matchesStatus && matchesCourse;
  });

  const handleConfirmDelete = async () => {
    if (!paperToDelete) return;
    const title = paperToDelete.title;
    try {
      await deleteMutation.mutateAsync(paperToDelete.id);
      setPaperToDelete(null);
      toast.success(`Paper "${title}" deleted`);
    } catch (err) {
      console.error("Failed to delete paper:", err);
      toast.error("Failed to delete paper");
    }
  };

  if (isLoading) {
    return <PapersSkeleton />;
  }

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Reusable Page Header with Breadcrumbs */}
      <PageHeader
        title={[{ label: "Question Papers" }]}
        badge={isAdmin && watcherMode ? "Watcher Active" : "Library"}
      />

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto px-3 sm:px-4 py-4 sm:py-6 w-full space-y-4 sm:space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
              Question Papers
            </h1>
            <p className="text-xs text-muted-foreground">
              Practice previous year papers, snip questions, and track revision progress.
            </p>
          </div>
          <AddPaperModal />
        </div>
        {/* Admin Watcher Control Toolbar */}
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

            <div className="flex items-center gap-1.5 bg-background p-1 rounded-lg border border-border shrink-0 w-full sm:w-auto justify-between sm:justify-start">
              <button
                type="button"
                onClick={() => setWatcherMode(false)}
                className={cn(
                  "flex-1 sm:flex-initial px-3 py-1 text-xs rounded-md font-medium transition-all cursor-pointer text-center",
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
                  "flex-1 sm:flex-initial px-3 py-1 text-xs rounded-md font-medium transition-all cursor-pointer flex items-center justify-center gap-1.5",
                  watcherMode
                    ? "bg-amber-500 text-white shadow-xs font-semibold dark:bg-amber-600"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>All Students</span>
              </button>
            </div>
          </div>
        )}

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
              className="gap-1.5 text-xs text-foreground cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </Button>
          </div>
        )}

        {/* Search & Filter Bar */}
        <div className="space-y-2.5">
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

          {/* Status & Course Filter Row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 select-none">
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
              {(
                [
                  { id: "all", label: "All Papers" },
                  { id: "has-pdf", label: "Has PDF" },
                  { id: "doubts", label: "Has Doubts" },
                  { id: "revision", label: "Needs Revision" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors shrink-0 cursor-pointer",
                    statusFilter === tab.id
                      ? "bg-primary text-primary-foreground border-primary font-semibold"
                      : "bg-card text-muted-foreground border-border hover:text-foreground"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {courses.length > 0 && (
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                aria-label="Filter by Course"
                className="h-7 rounded-md border border-border bg-card px-2.5 text-[11px] text-foreground outline-none focus:border-primary w-full sm:w-52"
              >
                <option value="all">All Courses / Exams</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Mobile Card List View (< md) */}
        <div className="block md:hidden space-y-3 select-none">
          {filteredPapers.length > 0 ? (
            filteredPapers.map((paper) => (
              <div
                key={paper.id}
                onClick={() => router.push(`/papers/${paper.id}`)}
                className="p-4 rounded-xl border border-border bg-card shadow-xs hover:border-primary/40 transition-all cursor-pointer space-y-3 group"
              >
                {/* Header: Title + Year + Delete */}
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                    <div className="min-w-0">
                      <h3 className="text-xs font-bold text-foreground group-hover:text-primary transition-colors leading-snug">
                        {paper.title}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                        <Badge variant="outline" className="text-[10px] font-mono h-4 px-1.5">
                          {paper.examYear}
                        </Badge>
                        <span className="text-[11px] text-muted-foreground">•</span>
                        <span className="text-[11px] text-muted-foreground truncate">
                          {paper.subject}
                        </span>
                      </div>
                    </div>
                  </div>

                  <Button
                    variant="ghost"
                    size="icon-xs"
                    onClick={(e) => {
                      e.stopPropagation();
                      setPaperToDelete(paper);
                    }}
                    className="h-7 w-7 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md shrink-0 cursor-pointer"
                    title="Delete paper"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>

                {/* Owner Info for Watcher Mode */}
                {isAdmin && watcherMode && paper.userEmail && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-muted/40 border border-border/60 text-[10px]">
                    <UserIcon className="w-3 h-3 text-muted-foreground shrink-0" />
                    <span className="text-foreground font-medium truncate">
                      {paper.userName || paper.userEmail.split("@")[0]}
                    </span>
                    <span className="text-muted-foreground truncate">
                      ({paper.userEmail})
                    </span>
                  </div>
                )}

                {/* Progress */}
                <div className="space-y-1">
                  <ProgressBar
                    value={paper.solvedCount}
                    total={paper.totalQuestions}
                    showLabel
                    size="xs"
                  />
                </div>

                {/* Footer: Badges + Open */}
                <div className="flex items-center justify-between pt-2 border-t border-border/60">
                  <div className="flex items-center gap-1.5">
                    {paper.doubtCount > 0 && (
                      <StatusBadge status="doubt" size="xs" />
                    )}
                    {paper.revisionCount > 0 && (
                      <StatusBadge status="revision" size="xs" />
                    )}
                    {paper.doubtCount === 0 && paper.revisionCount === 0 && (
                      <span className="text-[10px] text-muted-foreground">
                        No pending doubts
                      </span>
                    )}
                  </div>

                  <Button
                    variant="ghost"
                    size="xs"
                    className="text-xs group-hover:text-primary gap-1 font-semibold p-0 h-auto cursor-pointer"
                  >
                    <span>Solve & Notes</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="p-8 rounded-xl border border-border bg-card shadow-xs text-center">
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
            </div>
          )}
        </div>

        {/* Papers Desktop Table (hidden on mobile, visible on md+) */}
        <div className="hidden md:block rounded-xl border border-border bg-card shadow-sm overflow-hidden select-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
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
                {filteredPapers.length > 0 ? (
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

                      {/* Student / Owner (Watcher Mode only) */}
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

                      {/* Progress Bar */}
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

                      {/* Doubts and Revision */}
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
