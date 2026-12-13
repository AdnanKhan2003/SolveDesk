"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { apiClient, ApiResponseEnvelope } from "@/lib/axios";
import type { RevisionQueueItem } from "@/app/api/v1/revision-queue/route";
import type { DashboardStats } from "@/app/api/v1/dashboard/stats/route";
import { Sigma } from "@/components/icons/animated-icons";
import { cn } from "@/lib/utils";
import {
  CheckCircle2,
  HelpCircle,
  Clock,
  FileText,
  ArrowRight,
  BookOpen,
  Sparkles,
  CheckCheck,
  Target,
  Trophy,
  ShieldCheck,
  Eye,
  GraduationCap,
  Award,
} from "@/components/icons/animated-icons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ProgressBar } from "@/components/common/progress-bar";
import { StatusBadge } from "@/components/common/status-badge";
import { DashboardSkeleton } from "@/components/common/skeletons";
import { usePapersQuery } from "@/hooks/use-papers-query";
import { useCoursesQuery } from "@/hooks/use-courses-query";
import { useSession } from "@/lib/auth-client";
import { usePageTitle } from "@/hooks/use-page-title";
import { parseTargetExams } from "@/components/common/target-exams-input";

export default function DashboardPage() {
  usePageTitle("Dashboard");
  const { data: session } = useSession();
  const { data: papers = [], isLoading } = usePapersQuery();
  const { data: courses = [] } = useCoursesQuery();
  const { data: revisionQueue = [] } = useQuery<RevisionQueueItem[]>({
    queryKey: ["revision-queue"],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<RevisionQueueItem[]>>(
        "/revision-queue"
      );
      return res.data || [];
    },
  });
  const { data: stats } = useQuery<DashboardStats>({
    queryKey: ["dashboard-stats"],
    queryFn: async () => {
      const res = await apiClient.get<unknown, ApiResponseEnvelope<DashboardStats>>(
        "/dashboard/stats"
      );
      return res.data;
    },
  });

  const [queueFilter, setQueueFilter] = useState<"all" | "doubt" | "revision">("all");
  const [courseFilter, setCourseFilter] = useState<string>("all");

  const queueCourses = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of revisionQueue) {
      if (item.courseId && item.courseTitle) {
        map.set(item.courseId, item.courseTitle);
      }
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [revisionQueue]);

  const filteredQueue = useMemo(() => {
    return revisionQueue.filter((item) => {
      if (queueFilter !== "all" && item.status !== queueFilter) return false;
      if (courseFilter !== "all" && item.courseId !== courseFilter) return false;
      return true;
    });
  }, [revisionQueue, queueFilter, courseFilter]);

  if (isLoading) {
    return <DashboardSkeleton />;
  }

  const userAny = session?.user as Record<string, unknown> | undefined;
  const userName = session?.user?.name || "Student";
  const targetExam = (userAny?.targetExam as string) || "GATE CSE 2025";
  const targetScore = (userAny?.targetScore as string) || "Top 100 Rank / 85+ Marks";
  const role = (userAny?.role as string) || "user";
  const isAdmin = role === "admin";

  const totalSolved = papers.reduce((acc, p) => acc + (p.solvedCount || 0), 0);
  const totalDoubts = papers.reduce((acc, p) => acc + (p.doubtCount || 0), 0);
  const totalRevision = papers.reduce((acc, p) => acc + (p.revisionCount || 0), 0);
  const totalQuestions = papers.reduce(
    (acc, p) => acc + (p.totalQuestions || 0),
    0
  );
  const overallPercent =
    totalQuestions > 0 ? Math.round((totalSolved / totalQuestions) * 100) : 0;

  const activePaper = papers[0];
  const papersNeedingAttention = papers.filter(
    (p) => (p.doubtCount || 0) > 0 || (p.revisionCount || 0) > 0
  );

  const coursesCount = stats?.coursesCount ?? courses.filter((c) => c.category === "course").length;
  const examsCount = stats?.examsCount ?? courses.filter((c) => c.category !== "course").length;
  const subjectsCount = stats?.subjectsCount ?? 0;
  const unitsCount = stats?.unitsCount ?? 0;
  const topicsCount = stats?.topicsCount ?? 0;
  const subjectNotesCount = stats?.subjectNotesCount ?? 0;
  const subjectLmrCount = stats?.subjectLmrCount ?? 0;
  const subjectFormulasCount = stats?.subjectFormulasCount ?? 0;
  const papersCount = stats?.papersCount ?? papers.length;
  const questionsCount = stats?.questionsCount ?? totalQuestions;
  const questionsSolvedCount = stats?.questionsSolvedCount ?? totalSolved;
  const questionsDoubtCount = stats?.questionsDoubtCount ?? totalDoubts;
  const questionsRevisionCount = stats?.questionsRevisionCount ?? totalRevision;
  const paperNotesCount = stats?.paperNotesCount ?? 0;
  const paperLmrCount = stats?.paperLmrCount ?? 0;
  const paperFormulasCount = stats?.paperFormulasCount ?? 0;

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Reusable Page Header with Breadcrumbs */}
      <PageHeader
        title={[
          { label: "Dashboard", href: "/dashboard" },
          { label: "Overview" },
        ]}
        badge="Active"
      />

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto px-3 sm:px-4 py-4 sm:py-6 w-full space-y-4 sm:space-y-6">
        {/* Personalized Target Exam Header Banner */}
        <div className="relative overflow-hidden rounded-xl border border-border bg-gradient-to-r from-card via-card to-primary/5 p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                  Welcome back, {userName}!
                </h2>
                {isAdmin ? (
                  <Badge className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30 text-[10px] gap-1 font-semibold">
                    <ShieldCheck className="w-3 h-3" />
                    Admin Watcher
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="text-[10px]">
                    Personal Workspace
                  </Badge>
                )}
              </div>
              <div className="text-xs text-muted-foreground flex items-center gap-2 flex-wrap">
                <span className="flex items-center gap-1.5 font-medium text-foreground flex-wrap">
                  <Target className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Target:</span>
                  {parseTargetExams(targetExam).map((exam) => (
                    <Badge
                      key={exam}
                      variant="secondary"
                      className="text-[11px] font-semibold text-primary px-2 py-0 h-5"
                    >
                      {exam}
                    </Badge>
                  ))}
                </span>
                <span className="text-muted-foreground/40 hidden xs:inline">•</span>
                <span className="flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  Goal: <span className="font-medium text-foreground">{targetScore}</span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Link href="/papers">
                <Button size="xs" className="gap-1.5 text-xs font-semibold cursor-pointer h-7 px-2.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Question Papers</span>
                </Button>
              </Link>
              <Link href="/profile">
                <Button variant="outline" size="xs" className="gap-1 text-xs cursor-pointer h-7">
                  <Target className="w-3 h-3" />
                  <span>Update Target</span>
                </Button>
              </Link>
              {isAdmin && (
                <Link href="/papers?watcher=true">
                  <Button size="xs" className="gap-1 text-xs bg-amber-500 hover:bg-amber-600 text-white cursor-pointer shadow-xs h-7">
                    <Eye className="w-3 h-3" />
                    <span>Watcher Mode</span>
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Top Stat Cards (Reusable StatCard) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            title="Courses & Exams"
            value={coursesCount + examsCount}
            subtitle={`${coursesCount} Courses • ${examsCount} Exams • ${subjectsCount} Subjects`}
            icon={GraduationCap}
            variant="primary"
          />

          <StatCard
            title="Syllabus & Notes"
            value={topicsCount}
            subtitle={`${unitsCount} Units • ${subjectNotesCount} Notes • ${subjectLmrCount} LMR`}
            icon={BookOpen}
            variant="success"
          />

          <StatCard
            title="Formulas"
            value={subjectFormulasCount + paperFormulasCount}
            subtitle={`${subjectFormulasCount} Subject • ${paperFormulasCount} Question Paper`}
            icon={Sigma}
            variant="warning"
          />

          <StatCard
            title="Exam Papers"
            value={papersCount}
            subtitle={`${questionsSolvedCount}/${questionsCount} Solved • ${questionsDoubtCount} Doubt • ${questionsRevisionCount} Revise`}
            icon={FileText}
            variant="default"
          />
        </div>

        {/* Grouped Breakdown: Subject Study vs Question Papers */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-primary" />
                <h4 className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                  Subject Workspace
                </h4>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">
                {subjectsCount} Subjects
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Courses", value: coursesCount },
                { label: "Exams", value: examsCount },
                { label: "Subjects", value: subjectsCount },
                { label: "Units", value: unitsCount },
                { label: "Topics", value: topicsCount },
                { label: "Notes", value: subjectNotesCount },
                { label: "LMR", value: subjectLmrCount },
                { label: "Formulas", value: subjectFormulasCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-border/70 bg-muted/20 px-2.5 py-2"
                >
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {stat.value}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-500" />
                <h4 className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                  Question Papers
                </h4>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">
                {papersCount} Papers
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: "Papers", value: papersCount },
                { label: "Questions", value: questionsCount },
                { label: "Solved", value: questionsSolvedCount },
                { label: "Doubt", value: questionsDoubtCount },
                { label: "Revise", value: questionsRevisionCount },
                { label: "Notes", value: paperNotesCount },
                { label: "LMR", value: paperLmrCount },
                { label: "Formulas", value: paperFormulasCount },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg border border-border/70 bg-muted/20 px-2.5 py-2"
                >
                  <div className="text-sm font-bold text-foreground tabular-nums">
                    {stat.value}
                  </div>
                  <div className="text-[10px] text-muted-foreground truncate">
                    {stat.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2-Column Section: Active Paper & Revision Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Active In-Progress Paper Card (Takes 2 cols on lg) */}
          {activePaper && (
            <div className="lg:col-span-2 p-4 sm:p-6 rounded-xl border border-border bg-card shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <span className="text-[10px] uppercase tracking-wider font-bold text-primary font-mono block">
                      Current In-Progress Paper
                    </span>
                    <h3 className="text-sm sm:text-base font-bold text-foreground mt-0.5 truncate">
                      {activePaper.title}
                    </h3>
                  </div>
                  <Badge variant="outline" className="text-xs font-mono shrink-0">
                    {activePaper.examYear}
                  </Badge>
                </div>

                <ProgressBar
                  value={activePaper.solvedCount}
                  total={activePaper.totalQuestions}
                  showLabel
                  size="default"
                />
              </div>

              <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-3 pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground truncate">
                  Subject: <strong className="text-foreground">{activePaper.subject}</strong>
                </span>
                <Link href={`/papers/${activePaper.id}`}>
                  <Button size="xs" className="gap-1.5 text-xs font-semibold w-full xs:w-auto">
                    <span>Resume Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {/* Due for Revision Queue (Takes 1 col on lg) */}
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-sm space-y-3.5 flex flex-col">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <h4 className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                  Due for Revision
                </h4>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">
                {filteredQueue.length} / {revisionQueue.length} items
              </span>
            </div>

            {revisionQueue.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 bg-muted/40 p-0.5 rounded-lg border border-border">
                  {(
                    [
                      { id: "all", label: `All (${revisionQueue.length})` },
                      {
                        id: "doubt",
                        label: `Doubt (${revisionQueue.filter((q) => q.status === "doubt").length})`,
                      },
                      {
                        id: "revision",
                        label: `Revise (${revisionQueue.filter((q) => q.status === "revision").length})`,
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setQueueFilter(tab.id)}
                      className={cn(
                        "px-2 py-1 text-[10px] rounded-md font-medium transition-all cursor-pointer",
                        queueFilter === tab.id
                          ? "bg-background text-foreground shadow-xs font-semibold"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                {queueCourses.length > 1 && (
                  <select
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    aria-label="Filter revision queue by course"
                    className="h-7 rounded-md border border-border bg-background px-2 text-[10px] text-foreground outline-none focus:border-primary max-w-[140px]"
                  >
                    <option value="all">All Courses</option>
                    {queueCourses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {filteredQueue.length > 0 ? (
              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {filteredQueue.slice(0, 8).map((item) => (
                  <Link
                    key={item.id}
                    href={`/papers/${item.paperId}`}
                    className="block p-2.5 rounded-lg border border-border/70 bg-muted/20 hover:bg-muted/40 transition-colors group"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-bold text-primary shrink-0">
                          {item.questionNumber}
                        </span>
                        <span className="text-xs font-medium text-foreground group-hover:text-primary transition-colors truncate">
                          {item.paperTitle}
                        </span>
                      </div>
                      <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-transform group-hover:translate-x-0.5 shrink-0" />
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="text-[10px] text-muted-foreground truncate">
                        {item.courseTitle ? `${item.courseTitle} · ` : ""}
                        {item.subjectName} · P.{item.pageNumber}
                      </span>
                      <StatusBadge
                        status={item.status}
                        label={item.status === "doubt" ? "Doubt" : "Revise"}
                        size="xs"
                      />
                    </div>
                  </Link>
                ))}
              </div>
            ) : papersNeedingAttention.length > 0 && revisionQueue.length === 0 ? (
              <div className="space-y-2.5">
                {papersNeedingAttention.slice(0, 3).map((p) => (
                  <Link
                    key={p.id}
                    href={`/papers/${p.id}`}
                    className="block p-3 rounded-lg border border-border/70 bg-muted/20 hover:bg-muted/40 transition-colors group"
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate max-w-[180px]">
                        {p.title}
                      </span>
                      <ArrowRight className="w-3 h-3 text-muted-foreground group-hover:text-primary transition-transform group-hover:translate-x-0.5" />
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {p.doubtCount > 0 && (
                        <StatusBadge
                          status="doubt"
                          label={`${p.doubtCount} Doubts`}
                          size="xs"
                        />
                      )}
                      {p.revisionCount > 0 && (
                        <StatusBadge
                          status="revision"
                          label={`${p.revisionCount} Revise`}
                          size="xs"
                        />
                      )}
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground space-y-2">
                <CheckCheck className="w-8 h-8 mx-auto text-emerald-500/60" />
                <p className="text-xs font-medium text-foreground">
                  {revisionQueue.length > 0
                    ? "No matching items for this filter"
                    : "All caught up!"}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {revisionQueue.length > 0
                    ? "Try switching between All, Doubt, or Revise filters."
                    : "No pending doubts or revision markers across your exam papers."}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Courses & Subjects Quick Access */}
        <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <GraduationCap className="w-4 h-4 text-primary" />
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                Courses &amp; Exam Tracks ({courses.length})
              </h4>
            </div>
            <Link href="/courses">
              <Button variant="ghost" size="xs" className="text-xs gap-1 cursor-pointer">
                <span>View All</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </Link>
          </div>

          {courses.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {courses.slice(0, 6).map((course) => (
                <Link
                  key={course.id}
                  href={`/courses/${course.id}`}
                  className="p-3.5 rounded-lg border border-border/70 bg-muted/20 hover:bg-muted/40 hover:border-primary/40 transition-all flex items-center justify-between gap-3 group"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                      {course.category === "course" ? (
                        <GraduationCap className="w-4 h-4 text-primary" />
                      ) : (
                        <Award className="w-4 h-4 text-amber-500" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-bold text-foreground group-hover:text-primary transition-colors block truncate">
                        {course.title}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {course.subjectCount ?? 0} Subjects •{" "}
                        <span className="uppercase font-mono text-[10px]">
                          {course.category}
                        </span>
                      </span>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-all shrink-0" />
                </Link>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-muted-foreground">
                Organize subjects, topic notes, formulas, and PYQ papers under Courses or Exams.
              </p>
              <Link href="/courses">
                <Button variant="outline" size="xs" className="text-xs gap-1.5 cursor-pointer">
                  <GraduationCap className="w-3.5 h-3.5" />
                  Create First Course / Exam
                </Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
