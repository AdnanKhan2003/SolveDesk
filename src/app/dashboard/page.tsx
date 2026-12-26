"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, GraduationCap, RotateCcw, Target } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ProgressBar } from "@/components/common/progress-bar";
import { EmptyState } from "@/components/common/empty-state";
import { DashboardSkeleton } from "@/components/common/skeletons";
import { errorMessage, useCourses, useProgress, useRevisionQueue } from "@/hooks/use-hierarchy";
import { cn } from "@/lib/utils";
import type { Course, SubjectProgress } from "@/lib/api-types";
import { useSession } from "@/lib/auth-client";

export default function DashboardPage() {
  const { data: session } = useSession();
  const { data: courses = [], isLoading: coursesLoading } = useCourses();
  const { data: progress = [], isLoading: progressLoading, error } = useProgress();

  if (coursesLoading || progressLoading) return <DashboardSkeleton />;

  const userName = session?.user?.name || "Student";
  const totals = progress.reduce(
    (acc, p) => ({ total: acc.total + p.total, done: acc.done + p.done, revise: acc.revise + p.revise }),
    { total: 0, done: 0, revise: 0 }
  );

  const byCourse = new Map<string, SubjectProgress[]>();
  for (const p of progress) byCourse.set(p.courseId, [...(byCourse.get(p.courseId) ?? []), p]);

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeader title={[{ label: "Dashboard" }]}>
        <Link href="/courses">
          <Button size="xs" className="gap-1.5 text-xs font-semibold cursor-pointer h-7 px-2.5">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Courses</span>
          </Button>
        </Link>
      </PageHeader>

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-6xl w-full mx-auto space-y-4 sm:space-y-6">
        <div>
          <h1 className="text-base sm:text-lg font-bold text-foreground tracking-tight">Welcome back, {userName}!</h1>
          <p className="text-xs text-muted-foreground">Progress across your courses, from lesson statuses.</p>
        </div>

        {error && <p className="text-xs text-destructive">{errorMessage(error, "Could not load progress")}</p>}

        {courses.length === 0 ? (
          <EmptyState
            icon={GraduationCap}
            title="No courses yet"
            description="Create your first course and exam to start organising subjects and lessons."
            action={
              <Link href="/courses">
                <Button size="sm">Go to courses</Button>
              </Link>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              <StatCard title="Courses" value={courses.length} icon={GraduationCap} variant="primary" />
              <StatCard title="Subjects" value={progress.length} icon={BookOpen} />
              <StatCard
                title="Lessons done"
                value={`${totals.done}/${totals.total}`}
                subtitle={totals.total ? `${Math.round((totals.done / totals.total) * 100)}% complete` : "No lessons yet"}
                icon={CheckCircle2}
                variant="success"
              />
              <StatCard title="To revise" value={totals.revise} icon={RotateCcw} variant="warning" />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
              <div className="lg:col-span-2 space-y-4">
                {courses.map((course) => {
                  const subjects = byCourse.get(course.id) ?? [];
                  return (
                    <div key={course.id} className="rounded-xl border border-border bg-card p-4 space-y-3">
                      <Link href={`/courses/${course.id}`} className="flex items-center justify-between gap-2 group">
                        <h2 className="text-sm font-bold text-foreground truncate">
                          {course.course} · {course.exam}
                        </h2>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-foreground shrink-0" />
                      </Link>
                      {subjects.length === 0 ? (
                        <p className="text-xs text-muted-foreground">No subjects yet.</p>
                      ) : (
                        <ul className="space-y-2.5">
                          {subjects.map((s) => (
                            <li key={s.subjectId}>
                              <Link href={`/subjects/${s.subjectId}`} className="block space-y-1 group">
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-medium text-foreground truncate group-hover:underline">{s.subjectName}</span>
                                  <span className="text-muted-foreground shrink-0">
                                    {s.yearLabel} · {s.semesterLabel}
                                  </span>
                                </div>
                                <ProgressBar value={s.done} total={s.total} showLabel size="xs" />
                              </Link>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>

              <RevisionQueueCard courses={courses} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

type QueueFilter = "all" | "revise" | "in_progress";

const QUEUE_FILTERS: { id: QueueFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "revise", label: "Revise" },
  { id: "in_progress", label: "In progress" },
];

function RevisionQueueCard({ courses }: { courses: Course[] }) {
  const { data: queue = [], isLoading, error } = useRevisionQueue();
  const [status, setStatus] = useState<QueueFilter>("all");
  const [courseId, setCourseId] = useState("all");

  const items = queue.filter(
    (item) => (status === "all" || item.status === status) && (courseId === "all" || item.courseId === courseId)
  );

  return (
    <div className="rounded-xl border border-border bg-card p-4 space-y-3 h-fit">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
          <Target className="w-4 h-4 text-amber-500" />
          Revision queue
        </h2>
        <span className="text-[11px] text-muted-foreground">
          {items.length} / {queue.length}
        </span>
      </div>

      {queue.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5 bg-muted/40 p-0.5 rounded-md border border-border">
            {QUEUE_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatus(f.id)}
                className={cn(
                  "px-2 py-0.5 rounded text-[11px] font-medium cursor-pointer",
                  status === f.id ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>
          {courses.length > 1 && (
            <select
              aria-label="Filter by course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="h-6 min-w-0 flex-1 rounded-md border border-input bg-background px-1.5 text-[11px] text-foreground"
            >
              <option value="all">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.course} · {c.exam}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      {error ? (
        <p className="text-xs text-destructive">{errorMessage(error, "Could not load the revision queue")}</p>
      ) : isLoading ? (
        <p className="text-xs text-muted-foreground">Loading...</p>
      ) : items.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          {queue.length === 0 ? "No lessons marked to revise or in progress." : "Nothing matches these filters."}
        </p>
      ) : (
        <ul className="space-y-1 max-h-96 overflow-auto">
          {items.map((item) => (
            <li key={item.id}>
              <Link href={`/lessons/${item.id}`} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-muted">
                <span className="min-w-0">
                  <span className="block text-xs text-foreground truncate">{item.title}</span>
                  <span className="block text-[11px] text-muted-foreground truncate">{item.subjectName}</span>
                </span>
                <span
                  className={cn(
                    "shrink-0 text-[10px] font-semibold",
                    item.status === "revise" ? "text-amber-600 dark:text-amber-400" : "text-sky-600 dark:text-sky-400"
                  )}
                >
                  {item.status === "revise" ? "Revise" : "In progress"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
