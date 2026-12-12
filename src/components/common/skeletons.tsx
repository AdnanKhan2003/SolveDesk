import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * High-contrast skeleton primitive that stays clearly visible on both dark and light cards.
 */
function Bone({ className }: { className?: string }) {
  return (
    <Skeleton
      className={cn("bg-foreground/[0.08] dark:bg-white/[0.11]", className)}
    />
  );
}

/**
 * Reusable Page Header Skeleton with Breadcrumb trail placeholder
 */
export function PageHeaderSkeleton() {
  return (
    <header className="h-14 px-3 sm:px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none gap-2">
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <div className="flex items-center gap-2">
          <Bone className="h-4 w-16" />
          <span className="text-muted-foreground/40 text-xs">/</span>
          <Bone className="h-4 w-24 sm:w-28" />
        </div>
        <Bone className="h-4 w-14 rounded-full hidden xs:block" />
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <Bone className="h-8 w-8 rounded-md" />
      </div>
    </header>
  );
}

/**
 * Dashboard Page Skeleton (matches Target Banner + 4 Stat Cards + Active Paper/Queue + Courses Grid)
 */
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-7xl w-full mx-auto space-y-4 sm:space-y-6">
        {/* Personalized Target Exam Header Banner */}
        <div className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2 flex-wrap">
                <Bone className="h-6 w-48" />
                <Bone className="h-5 w-28 rounded-full" />
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                <Bone className="h-3.5 w-36" />
                <Bone className="h-3.5 w-40" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Bone className="h-7 w-28 rounded-md" />
            </div>
          </div>
        </div>

        {/* Top 4 Stat Cards (matches StatCard layout) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border-border bg-card shadow-sm">
              <CardContent className="p-4 flex items-center justify-between gap-3">
                <div className="space-y-2 min-w-0">
                  <Bone className="h-3 w-24" />
                  <div className="flex items-baseline gap-2">
                    <Bone className="h-7 w-12" />
                    <Bone className="h-3 w-20" />
                  </div>
                </div>
                <Bone className="w-10 h-10 rounded-lg shrink-0" />
              </CardContent>
            </Card>
          ))}
        </div>

        {/* 2-Column Split: Active Paper & Review Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* Active Paper Card Skeleton */}
          <div className="lg:col-span-2 p-4 sm:p-6 rounded-xl border border-border bg-card shadow-sm space-y-4 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-1.5">
                  <Bone className="h-2.5 w-36" />
                  <Bone className="h-5 w-52" />
                </div>
                <Bone className="h-5 w-20 rounded-md" />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Bone className="h-3 w-28" />
                  <Bone className="h-3 w-10" />
                </div>
                <Bone className="h-2.5 w-full rounded-full" />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border/60">
              <Bone className="h-3.5 w-40" />
              <Bone className="h-7 w-32 rounded-md" />
            </div>
          </div>

          {/* Review Queue Skeleton */}
          <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
              <div className="flex items-center gap-2">
                <Bone className="h-4 w-4 rounded-full" />
                <Bone className="h-3.5 w-32" />
              </div>
              <Bone className="h-3 w-12" />
            </div>

            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-3 rounded-lg border border-border/70 bg-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <Bone className="h-3.5 w-36" />
                    <Bone className="h-3 w-3" />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Bone className="h-4 w-16 rounded-full" />
                    <Bone className="h-4 w-16 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Courses & Exam Tracks Quick Access */}
        <div className="p-4 sm:p-6 rounded-xl border border-border bg-card shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-border/60 pb-2.5">
            <div className="flex items-center gap-2">
              <Bone className="h-4 w-4 rounded-md" />
              <Bone className="h-3.5 w-44" />
            </div>
            <Bone className="h-6 w-20 rounded-md" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="p-3.5 rounded-lg border border-border/70 bg-muted/20 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5">
                  <Bone className="w-8 h-8 rounded-lg shrink-0" />
                  <div className="space-y-1.5">
                    <Bone className="h-3.5 w-28" />
                    <Bone className="h-2.5 w-20" />
                  </div>
                </div>
                <Bone className="h-3.5 w-3.5 shrink-0" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Question Papers Page Skeleton (matches Search/Filter Bar + Status Pills + Mobile Cards & Desktop Table)
 */
export function PapersSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-7xl w-full mx-auto space-y-4 sm:space-y-6">
        {/* Search & Filter Bar + Status & Course Filter Row */}
        <div className="space-y-2.5">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-1 rounded-xl">
            <Bone className="h-9 w-full sm:w-72 rounded-lg" />
            <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-hidden">
              <Bone className="h-7 w-12 rounded-md" />
              <Bone className="h-7 w-28 rounded-md" />
              <Bone className="h-7 w-24 rounded-md" />
              <Bone className="h-7 w-20 rounded-md" />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-hidden">
              <Bone className="h-6 w-20 rounded-md" />
              <Bone className="h-6 w-16 rounded-md" />
              <Bone className="h-6 w-20 rounded-md" />
              <Bone className="h-6 w-24 rounded-md" />
            </div>
            <Bone className="h-7 w-full sm:w-52 rounded-md" />
          </div>
        </div>

        {/* Mobile Card List Skeleton (< md) */}
        <div className="block md:hidden space-y-3">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <Bone className="w-4 h-4 mt-0.5 shrink-0" />
                  <div className="space-y-1.5">
                    <Bone className="h-4 w-44" />
                    <Bone className="h-3 w-20" />
                  </div>
                </div>
                <Bone className="h-7 w-7 rounded-md" />
              </div>
              <div className="flex items-center gap-2">
                <Bone className="h-5 w-24 rounded-md" />
                <Bone className="h-5 w-20 rounded-full" />
              </div>
              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between">
                  <Bone className="h-2.5 w-16" />
                  <Bone className="h-2.5 w-10" />
                </div>
                <Bone className="h-2 w-full rounded-full" />
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Papers Table Container (md+) */}
        <div className="hidden md:block rounded-xl border border-border bg-card shadow-sm overflow-hidden select-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="py-3.5 px-4"><Bone className="h-3 w-24" /></th>
                  <th className="py-3.5 px-4"><Bone className="h-3 w-20" /></th>
                  <th className="py-3.5 px-4"><Bone className="h-3 w-28" /></th>
                  <th className="py-3.5 px-4"><Bone className="h-3 w-24" /></th>
                  <th className="py-3.5 px-4"><Bone className="h-3 w-20" /></th>
                  <th className="py-3.5 px-4 text-right"><Bone className="h-3 w-16 ml-auto" /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        <Bone className="h-4 w-44" />
                        <Bone className="h-2.5 w-24" />
                      </div>
                    </td>
                    <td className="py-4 px-4"><Bone className="h-4 w-20" /></td>
                    <td className="py-4 px-4"><Bone className="h-5 w-28 rounded-md" /></td>
                    <td className="py-4 px-4">
                      <div className="space-y-1.5 w-32">
                        <Bone className="h-3 w-20" />
                        <Bone className="h-2 w-full rounded-full" />
                      </div>
                    </td>
                    <td className="py-4 px-4"><Bone className="h-4 w-16 rounded-full" /></td>
                    <td className="py-4 px-4 text-right">
                      <Bone className="h-7 w-20 rounded-md ml-auto" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Paper Workspace (Dual-Pane) Skeleton
 */
export function WorkspaceSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Workspace Header Skeleton */}
      <header className="h-14 px-3 sm:px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Bone className="h-4 w-16" />
            <span className="text-muted-foreground/40 text-xs">/</span>
            <Bone className="h-4 w-28 sm:w-32" />
            <span className="text-muted-foreground/40 text-xs hidden sm:inline">/</span>
            <Bone className="h-4 w-12 hidden sm:block" />
          </div>
          <Bone className="h-4 w-16 rounded-full hidden xs:block" />
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Bone className="h-8 w-8 rounded-md" />
        </div>
      </header>

      {/* Dual Panel Split */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Panel: PDF Viewer Placeholder (55% on lg, 100% on mobile) */}
        <div className="w-full lg:w-[55%] h-full lg:border-r border-border bg-card/40 flex flex-col min-w-0 lg:min-w-[380px]">
          <div className="h-11 px-3 sm:px-4 border-b border-border bg-card flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bone className="h-6 w-20 rounded-md" />
              <Bone className="h-6 w-16 rounded-md" />
            </div>
            <div className="flex items-center gap-2">
              <Bone className="h-6 w-24 rounded-md" />
              <Bone className="h-6 w-20 rounded-md" />
            </div>
          </div>
          <div className="flex-1 p-4 sm:p-6 flex flex-col items-center justify-center bg-muted/10 overflow-hidden">
            <div className="w-[85%] max-w-xl h-[80%] rounded-lg border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-sm">
              <div className="space-y-3">
                <Bone className="h-5 w-48" />
                <Bone className="h-3 w-72 max-w-full" />
              </div>
              <div className="space-y-2 pt-4">
                <Bone className="h-3 w-full" />
                <Bone className="h-3 w-full" />
                <Bone className="h-3 w-3/4" />
              </div>
              <div className="h-36 rounded-md border border-dashed border-border bg-muted/20 flex items-center justify-center">
                <Bone className="h-4 w-32" />
              </div>
              <div className="space-y-2 pt-2">
                <Bone className="h-3 w-full" />
                <Bone className="h-3 w-2/3" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Workspace Tabs & Editor Placeholder */}
        <div className="hidden lg:flex flex-1 h-full flex-col bg-card min-w-[360px]">
          <div className="h-11 px-4 border-b border-border flex items-center justify-between bg-card">
            <div className="flex items-center gap-2">
              <Bone className="h-7 w-20 rounded-md" />
              <Bone className="h-7 w-24 rounded-md" />
              <Bone className="h-7 w-20 rounded-md" />
            </div>
            <Bone className="h-6 w-16 rounded-full" />
          </div>

          <div className="p-4 border-b border-border/60 flex items-center justify-between bg-muted/10">
            <div className="space-y-1">
              <Bone className="h-4 w-36" />
              <Bone className="h-3 w-24" />
            </div>
            <div className="flex items-center gap-1.5">
              <Bone className="h-6 w-16 rounded-md" />
              <Bone className="h-6 w-16 rounded-md" />
            </div>
          </div>

          <div className="flex-1 p-6 space-y-4">
            <Bone className="h-8 w-full rounded-md" />
            <div className="space-y-2.5 pt-2">
              <Bone className="h-3.5 w-full" />
              <Bone className="h-3.5 w-5/6" />
              <Bone className="h-3.5 w-full" />
              <Bone className="h-3.5 w-2/3" />
            </div>
            <Bone className="h-28 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Profile Page Skeleton (matches X/Twitter-style Cover + Overlapping Avatar + Account & Exam Goal Cards)
 */
export function ProfileSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-4xl w-full mx-auto space-y-4 sm:space-y-6">
        {/* X / Twitter-style Profile Header Card */}
        <Card className="bg-card shadow-sm border-border overflow-hidden p-0">
          {/* Cover Banner */}
          <Bone className="h-28 sm:h-36 w-full rounded-none" />

          <div className="px-4 sm:px-6 pb-5">
            {/* Avatar + Edit profile pill */}
            <div className="flex items-end justify-between -mt-10 sm:-mt-12 mb-3 gap-3">
              <div className="rounded-full ring-4 ring-card bg-card shrink-0">
                <Bone className="w-20 h-20 sm:w-24 sm:h-24 rounded-full" />
              </div>
              <Bone className="h-8 w-24 rounded-full" />
            </div>

            {/* Name & Handle */}
            <div className="space-y-1.5">
              <Bone className="h-5 w-40" />
              <Bone className="h-3 w-52" />
            </div>

            {/* Bio */}
            <Bone className="h-4 w-72 max-w-full mt-3" />

            {/* Metadata Pills */}
            <div className="flex flex-wrap items-center gap-4 mt-3">
              <Bone className="h-3.5 w-28" />
              <Bone className="h-3.5 w-32" />
              <Bone className="h-3.5 w-28" />
            </div>

            {/* Stats Row */}
            <div className="flex items-center gap-5 mt-3.5 pt-3 border-t border-border/60">
              <Bone className="h-4 w-28" />
              <Bone className="h-4 w-24" />
            </div>
          </div>
        </Card>

        {/* Account Details Card Skeleton */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Bone className="h-4 w-32" />
            <Bone className="h-3 w-64 max-w-full" />
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-1.5">
              <Bone className="h-3 w-20" />
              <Bone className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Bone className="h-3 w-24" />
              <Bone className="h-9 w-full rounded-md" />
            </div>
          </CardContent>
        </Card>

        {/* Exam Goals Card Skeleton */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Bone className="h-4 w-48" />
            <Bone className="h-3 w-80 max-w-full" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Bone className="h-3 w-32" />
              <Bone className="h-9 w-full rounded-md" />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-6 w-24 rounded-md" />
                ))}
              </div>
            </div>
            <div className="space-y-2 pt-2 border-t border-border/60">
              <Bone className="h-3 w-36" />
              <Bone className="h-9 w-full rounded-md" />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

/**
 * Courses Grid Skeleton (reused inside CoursesPage & CoursesSkeleton)
 */
export function CoursesGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4"
        >
          <div className="space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bone className="w-9 h-9 rounded-lg shrink-0" />
                <div className="space-y-1.5">
                  <Bone className="h-4 w-32" />
                  <Bone className="h-4 w-16 rounded-full" />
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Bone className="h-7 w-7 rounded-md" />
                <Bone className="h-7 w-7 rounded-md" />
              </div>
            </div>
            <div className="space-y-1.5 pt-1">
              <Bone className="h-3 w-full" />
              <Bone className="h-3 w-2/3" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border/60">
            <Bone className="h-3.5 w-20" />
            <Bone className="h-3.5 w-24" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Courses Page Full Skeleton (for courses/loading.tsx)
 */
export function CoursesSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />
      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <Bone className="h-9 w-full sm:w-72 rounded-lg" />
          <Bone className="h-8 w-44 rounded-lg" />
        </div>
        <CoursesGridSkeleton />
      </div>
    </div>
  );
}

/**
 * Course Subjects Grid Skeleton (reused inside CourseSubjectsPage & CourseSubjectsSkeleton)
 */
export function CourseSubjectsGridSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs flex flex-col justify-between gap-4"
        >
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <Bone className="w-9 h-9 rounded-lg shrink-0" />
                <div className="space-y-1.5">
                  <Bone className="h-4 w-36" />
                  <Bone className="h-4 w-14 rounded-full" />
                </div>
              </div>
              <div className="flex items-center gap-1">
                <Bone className="h-7 w-7 rounded-md" />
                <Bone className="h-7 w-7 rounded-md" />
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              <Bone className="h-5 w-16 rounded-md" />
              <Bone className="h-5 w-20 rounded-md" />
              <Bone className="h-5 w-20 rounded-md" />
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 border-t border-border/60">
            <Bone className="h-3.5 w-24" />
            <Bone className="h-3.5 w-28" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Course Subjects Page Full Skeleton (for courses/[id]/loading.tsx)
 */
export function CourseSubjectsSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />
      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
        <CourseSubjectsGridSkeleton />
      </div>
    </div>
  );
}

/**
 * Subject Workspace Page Skeleton (matches Header + 4 Tabs + Topic Sidebar + Split Editor/Preview)
 */
export function SubjectWorkspaceSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      {/* 4-Tab Bar */}
      <div className="h-11 px-3 sm:px-4 border-b border-border bg-muted/20 flex items-center gap-2 overflow-hidden shrink-0">
        <Bone className="h-7 w-20 rounded-md" />
        <Bone className="h-7 w-32 rounded-md" />
        <Bone className="h-7 w-24 rounded-md" />
        <Bone className="h-7 w-36 rounded-md" />
      </div>

      {/* Topic Sidebar + Split Editor/Preview */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Topic Sidebar */}
        <aside className="w-full md:w-56 border-b md:border-b-0 md:border-r border-border bg-muted/10 p-2.5 flex md:flex-col gap-2 shrink-0 overflow-hidden">
          <Bone className="h-4 w-24 hidden md:block mb-1" />
          {Array.from({ length: 4 }).map((_, i) => (
            <Bone key={i} className="h-8 w-28 md:w-full rounded-md shrink-0" />
          ))}
        </aside>

        {/* Split Editor & Preview */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
          <div className="p-4 sm:p-6 border-b lg:border-b-0 lg:border-r border-border space-y-3">
            <Bone className="h-8 w-full rounded-md" />
            <Bone className="h-4 w-3/4" />
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-5/6" />
            <Bone className="h-32 w-full rounded-lg" />
          </div>
          <div className="hidden lg:block p-6 space-y-3 bg-muted/5">
            <Bone className="h-5 w-40" />
            <Bone className="h-4 w-full" />
            <Bone className="h-4 w-2/3" />
            <Bone className="h-24 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Auth Form Skeleton (used inside Suspense fallbacks on Login, Signup, Reset Password)
 */
export function AuthCardSkeleton({
  fields = 2,
  showFooter = false,
}: {
  fields?: number;
  showFooter?: boolean;
}) {
  return (
    <div className="space-y-5">
      <div className="space-y-1.5">
        <Bone className="h-7 w-48" />
        <Bone className="h-3.5 w-60" />
      </div>

      <div className="space-y-4">
        {Array.from({ length: fields }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <Bone className="h-3 w-24" />
            <Bone className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>

      <Bone className="h-10 w-full rounded-lg" />

      {showFooter && (
        <div className="flex justify-center pt-1">
          <Bone className="h-3.5 w-44" />
        </div>
      )}
    </div>
  );
}

/**
 * Full Split-Screen Auth Page Skeleton (for login/loading.tsx, signup/loading.tsx, forgot-password/loading.tsx, reset-password/loading.tsx)
 */
export function AuthPageSkeleton({
  fields = 2,
  showFooter = false,
}: {
  fields?: number;
  showFooter?: boolean;
}) {
  return (
    <div className="min-h-screen w-full flex bg-background select-none">
      {/* Left Brand Panel Skeleton */}
      <aside className="hidden lg:flex lg:w-1/2 flex-col justify-between p-10 border-r border-border bg-muted/30 dark:bg-card/60">
        <div className="flex items-center gap-2.5">
          <Bone className="w-7 h-7 rounded-md" />
          <Bone className="h-4 w-24" />
          <Bone className="h-5 w-20 rounded-full" />
        </div>
        <div className="space-y-2.5 max-w-md">
          <Bone className="h-8 w-44" />
          <Bone className="h-4 w-80" />
        </div>
        <Bone className="h-3 w-28" />
      </aside>

      {/* Right Form Panel Skeleton */}
      <main className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative">
        <Bone className="w-8 h-8 rounded-md absolute top-4 right-4 sm:top-6 sm:right-6" />
        <div className="w-full max-w-[360px] space-y-7">
          <div className="flex lg:hidden items-center gap-2.5">
            <Bone className="w-6 h-6 rounded-md" />
            <Bone className="h-4 w-24" />
          </div>
          <AuthCardSkeleton fields={fields} showFooter={showFooter} />
        </div>
      </main>
    </div>
  );
}

/**
 * Settings Page Skeleton (matches Appearance + Workspace Preferences + Account & Security + Shortcuts)
 */
export function SettingsSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-3.5 sm:p-6 max-w-4xl w-full mx-auto space-y-4 sm:space-y-6">
        <div className="space-y-1.5">
          <Bone className="h-6 w-28" />
          <Bone className="h-3.5 w-64" />
        </div>

        {/* Appearance Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Bone className="h-4 w-32" />
            <Bone className="h-3 w-56" />
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <Bone className="h-20 rounded-xl" />
            <Bone className="h-20 rounded-xl" />
            <Bone className="h-20 rounded-xl" />
          </CardContent>
        </Card>

        {/* Study & Workspace Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Bone className="h-4 w-44" />
            <Bone className="h-3 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Bone className="h-3.5 w-36" />
                <Bone className="h-3 w-52" />
              </div>
              <Bone className="h-8 w-28 rounded-md" />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-border/60">
              <div className="space-y-1">
                <Bone className="h-3.5 w-40" />
                <Bone className="h-3 w-56" />
              </div>
              <Bone className="h-6 w-11 rounded-full" />
            </div>
          </CardContent>
        </Card>

        {/* Account & Security Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Bone className="h-4 w-40" />
            <Bone className="h-3 w-60" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Bone className="h-12 w-full rounded-lg" />
            <Bone className="h-12 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
