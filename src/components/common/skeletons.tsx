import React from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { Card, CardContent, CardHeader } from "@/components/ui/card";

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

export function DashboardSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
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

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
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

export function PapersSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-1 rounded-xl">
          <Skeleton className="h-9 w-full sm:w-72 rounded-lg" />
          <div className="flex items-center gap-1.5 w-full sm:w-auto overflow-hidden">
            <Skeleton className="h-7 w-12 rounded-md" />
            <Skeleton className="h-7 w-28 rounded-md" />
            <Skeleton className="h-7 w-24 rounded-md" />
            <Skeleton className="h-7 w-20 rounded-md" />
          </div>
        </div>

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

export function WorkspaceSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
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

      <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
        <div className="w-full lg:w-[55%] h-full lg:border-r border-border bg-card/40 flex flex-col min-w-0 lg:min-w-[380px]">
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

        <div className="hidden lg:flex flex-1 h-full flex-col bg-card min-w-[360px]">
          <div className="h-11 px-4 border-b border-border flex items-center justify-between bg-card">
            <div className="flex items-center gap-2">
              <Skeleton className="h-7 w-20 rounded-md" />
              <Skeleton className="h-7 w-24 rounded-md" />
              <Skeleton className="h-7 w-20 rounded-md" />
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>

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

export function ProfileSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto p-6 max-w-4xl w-full mx-auto space-y-6">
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
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-3.5 w-60" />
      </div>

      <div className="space-y-4">
        {Array.from({ length: fields }).map((_, idx) => (
          <div key={idx} className="space-y-1.5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-full rounded-lg" />
          </div>
        ))}
      </div>

      <Skeleton className="h-10 w-full rounded-lg" />

      {showFooter && (
        <div className="flex justify-center pt-1">
          <Skeleton className="h-3.5 w-44" />
        </div>
      )}
    </div>
  );
}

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
          <Skeleton className="w-7 h-7 rounded-md" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-5 w-20 rounded-full" />
        </div>
        <div className="space-y-2.5 max-w-md">
          <Skeleton className="h-8 w-44" />
          <Skeleton className="h-4 w-80" />
        </div>
        <Skeleton className="h-3 w-28" />
      </aside>

      {/* Right Form Panel Skeleton */}
      <main className="flex-1 flex flex-col justify-center items-center p-6 sm:p-10 relative">
        <Skeleton className="w-8 h-8 rounded-md absolute top-4 right-4 sm:top-6 sm:right-6" />
        <div className="w-full max-w-[360px] space-y-7">
          <div className="flex lg:hidden items-center gap-2.5">
            <Skeleton className="w-6 h-6 rounded-md" />
            <Skeleton className="h-4 w-24" />
          </div>
          <AuthCardSkeleton fields={fields} showFooter={showFooter} />
        </div>
      </main>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />

      <div className="flex-1 overflow-auto px-3 sm:px-4 py-4 sm:py-6 max-w-4xl w-full space-y-4 sm:space-y-6">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-3.5 w-64" />
        </div>

        {/* Appearance Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-56" />
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-3">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-20 rounded-xl" />
          </CardContent>
        </Card>

        {/* Study & Workspace Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-64" />
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Skeleton className="h-3.5 w-36" />
                <Skeleton className="h-3 w-52" />
              </div>
              <Skeleton className="h-8 w-28 rounded-md" />
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-border/60">
              <div className="space-y-1">
                <Skeleton className="h-3.5 w-40" />
                <Skeleton className="h-3 w-56" />
              </div>
              <Skeleton className="h-6 w-11 rounded-full" />
            </div>
          </CardContent>
        </Card>

        {/* Account & Security Card */}
        <Card className="border-border bg-card shadow-sm">
          <CardHeader className="pb-3 space-y-1.5">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-60" />
          </CardHeader>
          <CardContent className="space-y-3">
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export function HierarchySkeleton() {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <PageHeaderSkeleton />
      <div className="flex-1 overflow-auto p-3.5 sm:p-6 w-full max-w-4xl mx-auto space-y-6">
        <div className="space-y-1.5">
          <Skeleton className="h-6 w-56" />
          <Skeleton className="h-3.5 w-40" />
        </div>
        <div className="space-y-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      </div>
    </div>
  );
}
