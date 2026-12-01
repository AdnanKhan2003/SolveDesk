import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

/**
 * Reusable Page Header Skeleton with Breadcrumb trail placeholder
 */
export function PageHeaderSkeleton() {
  return (
    <header className="h-14 px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none">
      <div className="flex items-center gap-2.5">
        <div className="flex items-center gap-2">
          <Skeleton className="h-4 w-16" />
          <span className="text-muted-foreground/40 text-xs">/</span>
          <Skeleton className="h-4 w-28" />
        </div>
        <Skeleton className="h-4 w-14 rounded-full" />
      </div>
      <div className="flex items-center gap-3">
        <Skeleton className="h-7 w-24 rounded-md" />
        <span className="text-border">|</span>
        <Skeleton className="h-8 w-8 rounded-md" />
      </div>
    </header>
  );
}

/**
 * Dashboard Page Skeleton
 */
export function DashboardSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* Top 4 Stat Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="border-border bg-card shadow-sm p-4 h-24 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-7 w-7 rounded-lg" />
              </div>
              <div className="space-y-1">
                <Skeleton className="h-6 w-16" />
                <Skeleton className="h-2.5 w-32" />
              </div>
            </Card>
          ))}
        </div>

        {/* 2-Column Split: Active Paper & Review Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Active Paper Card Skeleton */}
          <Card className="lg:col-span-2 p-6 border-border bg-card shadow-sm space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-1.5">
                  <Skeleton className="h-2.5 w-36" />
                  <Skeleton className="h-5 w-52" />
                </div>
                <Skeleton className="h-5 w-20 rounded-md" />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-28" />
                  <Skeleton className="h-3 w-10" />
                </div>
                <Skeleton className="h-2.5 w-full rounded-full" />
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border/60">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-7 w-32 rounded-md" />
            </div>
          </Card>

          {/* Review Queue Skeleton */}
          <Card className="p-6 border-border bg-card shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-3">
              <div className="flex items-center gap-2">
                <Skeleton className="h-4 w-4 rounded-full" />
                <Skeleton className="h-3.5 w-32" />
              </div>
              <Skeleton className="h-3 w-12" />
            </div>

            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="p-3 rounded-lg border border-border/70 bg-muted/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-3" />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Skeleton className="h-4 w-16 rounded-full" />
                    <Skeleton className="h-4 w-16 rounded-full" />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

/**
 * Question Papers Table Page Skeleton
 */
export function PapersSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* Search & Filter Bar Skeleton */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-1 rounded-xl">
          <Skeleton className="h-9 w-full sm:w-72 rounded-lg" />
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-hidden">
            <Skeleton className="h-7 w-12 rounded-md" />
            <Skeleton className="h-7 w-28 rounded-md" />
            <Skeleton className="h-7 w-24 rounded-md" />
            <Skeleton className="h-7 w-20 rounded-md" />
          </div>
        </div>

        {/* Papers Table Container */}
        <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden select-none">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40">
                  <th className="py-3.5 px-4"><Skeleton className="h-3 w-24" /></th>
                  <th className="py-3.5 px-4"><Skeleton className="h-3 w-20" /></th>
                  <th className="py-3.5 px-4"><Skeleton className="h-3 w-28" /></th>
                  <th className="py-3.5 px-4"><Skeleton className="h-3 w-24" /></th>
                  <th className="py-3.5 px-4"><Skeleton className="h-3 w-20" /></th>
                  <th className="py-3.5 px-4 text-right"><Skeleton className="h-3 w-16 ml-auto" /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        <Skeleton className="h-4 w-44" />
                        <Skeleton className="h-2.5 w-24" />
                      </div>
                    </td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-20" /></td>
                    <td className="py-4 px-4"><Skeleton className="h-5 w-28 rounded-md" /></td>
                    <td className="py-4 px-4">
                      <div className="space-y-1.5 w-32">
                        <Skeleton className="h-3 w-20" />
                        <Skeleton className="h-2 w-full rounded-full" />
                      </div>
                    </td>
                    <td className="py-4 px-4"><Skeleton className="h-4 w-16 rounded-full" /></td>
                    <td className="py-4 px-4 text-right">
                      <Skeleton className="h-7 w-20 rounded-md ml-auto" />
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
      <header className="h-14 px-4 border-b border-border bg-card/70 flex items-center justify-between shrink-0 select-none">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-2">
            <Skeleton className="h-4 w-16" />
            <span className="text-muted-foreground/40 text-xs">/</span>
            <Skeleton className="h-4 w-32" />
            <span className="text-muted-foreground/40 text-xs">/</span>
            <Skeleton className="h-4 w-12" />
          </div>
          <Skeleton className="h-4 w-16 rounded-full" />
        </div>
        <div className="flex items-center gap-3">
          <Skeleton className="h-4 w-28" />
          <span className="text-border">|</span>
          <Skeleton className="h-7 w-32 rounded-md" />
          <span className="text-border">|</span>
          <Skeleton className="h-8 w-8 rounded-md" />
        </div>
      </header>

      {/* Dual Panel Split */}
      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        {/* Left Panel: PDF Viewer Placeholder (55% on lg, 100% on mobile) */}
        <div className="w-full lg:w-[55%] h-full lg:border-r border-border bg-card/40 flex flex-col min-w-0 lg:min-w-[380px]">
          {/* PDF Toolbar */}
          <div className="h-11 px-3 sm:px-4 border-b border-border bg-card flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-20 rounded-md" />
              <Skeleton className="h-6 w-16 rounded-md" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton className="h-6 w-24 rounded-md" />
              <Skeleton className="h-6 w-20 rounded-md" />
            </div>
          </div>
          {/* PDF Canvas Area */}
          <div className="flex-1 p-4 sm:p-6 flex flex-col items-center justify-center bg-muted/10 overflow-hidden">
            <div className="w-[85%] max-w-xl h-[80%] rounded-lg border border-border/80 bg-card p-6 sm:p-8 space-y-6 shadow-sm">
              <div className="space-y-3">
                <Skeleton className="h-5 w-48" />
                <Skeleton className="h-3 w-72" />
              </div>
              <div className="space-y-2 pt-4">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-3/4" />
              </div>
              <div className="h-36 rounded-md border border-dashed border-border bg-muted/20 flex items-center justify-center">
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="space-y-2 pt-2">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
            </div>
          </div>
        </div>

        {/* Right Panel: Workspace Tabs & Editor Placeholder (45% on lg, hidden on mobile) */}
        <div className="hidden lg:flex flex-1 h-full flex-col bg-card min-w-[360px]">
          {/* Tab Header */}
          <div className="h-11 px-4 border-b border-border flex items-center justify-between bg-card">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-20 rounded-md" />
              <Skeleton className="h-7 w-24 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-md" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>

          {/* Active Question Bar */}
          <div className="p-4 border-b border-border/60 flex items-center justify-between bg-muted/10">
            <div className="space-y-1">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-24" />
            </div>
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-6 w-16 rounded-md" />
              <Skeleton className="h-6 w-16 rounded-md" />
            </div>
          </div>

          {/* Editor Content Area */}
          <div className="flex-1 p-6 space-y-4">
            <Skeleton className="h-8 w-full rounded-md" />
            <div className="space-y-2.5 pt-2">
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-5/6" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-2/3" />
            </div>
            <Skeleton className="h-28 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Profile Page Skeleton
 */
export function ProfileSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-6 max-w-4xl w-full mx-auto space-y-6">
        {/* User Card Skeleton */}
        <Card className="border-border bg-card p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
            <Skeleton className="w-16 h-16 rounded-full shrink-0" />
            <div className="space-y-2 text-center sm:text-left flex-1">
              <Skeleton className="h-6 w-40 mx-auto sm:mx-0" />
              <Skeleton className="h-3.5 w-52 mx-auto sm:mx-0" />
              <div className="flex items-center justify-center sm:justify-start gap-2 pt-1">
                <Skeleton className="h-5 w-24 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
            </div>
          </div>
        </Card>

        {/* Form Card Skeleton */}
        <Card className="border-border bg-card p-6 shadow-sm space-y-6">
          <div className="space-y-1.5 border-b border-border/60 pb-4">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-3 w-64" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
            <div className="space-y-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Skeleton className="h-8 w-28 rounded-md" />
          </div>
        </Card>
      </div>
    </div>
  );
}
