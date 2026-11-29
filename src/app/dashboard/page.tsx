"use client";

import React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  HelpCircle,
  Clock,
  FileText,
  ArrowRight,
  BookOpen,
  Sparkles,
  CheckCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ProgressBar } from "@/components/common/progress-bar";
import { StatusBadge } from "@/components/common/status-badge";
import { usePapersQuery } from "@/hooks/use-papers-query";

export default function DashboardPage() {
  const { data: papers = [], isLoading } = usePapersQuery();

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

  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      {/* Reusable Page Header */}
      <PageHeader title="Study Dashboard" badge="Overview">
        <Link href="/papers">
          <Button size="xs" className="gap-1.5 text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5" />
            <span>Go to Question Papers</span>
          </Button>
        </Link>
      </PageHeader>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto p-6 max-w-7xl w-full mx-auto space-y-6">
        {/* Top Stat Cards (Reusable StatCard) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-24 bg-card rounded-xl border border-border p-4 animate-pulse"
              >
                <div className="h-4 bg-muted rounded w-24 mb-2" />
                <div className="h-6 bg-muted rounded w-16" />
              </div>
            ))
          ) : (
            <>
              <StatCard
                title="Questions Solved"
                value={totalSolved}
                subtitle={`${overallPercent}% of ${totalQuestions} questions`}
                icon={CheckCircle2}
                variant="success"
              />

              <StatCard
                title="Pending Doubts"
                value={totalDoubts}
                subtitle="Concept review queue"
                icon={HelpCircle}
                variant="danger"
              />

              <StatCard
                title="Marked for Revision"
                value={totalRevision}
                subtitle="High-yield formula triggers"
                icon={Clock}
                variant="warning"
              />

              <StatCard
                title="Total Exam Papers"
                value={papers.length}
                subtitle="Available PYQs"
                icon={FileText}
                variant="primary"
              />
            </>
          )}
        </div>

        {/* 2-Column Section: Active Paper & Revision Queue */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Active In-Progress Paper Card (Takes 2 cols on lg) */}
          {activePaper && (
            <div className="lg:col-span-2 p-6 rounded-xl border border-border bg-card shadow-sm space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-[10px] uppercase tracking-wider font-bold text-primary font-mono">
                      Current In-Progress Paper
                    </span>
                    <h3 className="text-base font-bold text-foreground mt-0.5">
                      {activePaper.title}
                    </h3>
                  </div>
                  <Badge variant="outline" className="text-xs font-mono">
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

              <div className="flex items-center justify-between pt-4 border-t border-border/60">
                <span className="text-xs text-muted-foreground">
                  Subject: <strong className="text-foreground">{activePaper.subject}</strong>
                </span>
                <Link href={`/papers/${activePaper.id}`}>
                  <Button size="xs" className="gap-1.5 text-xs font-semibold">
                    <span>Resume Workspace</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          )}

          {/* Quick Revision & Doubt Queue (Takes 1 col on lg) */}
          <div className="p-6 rounded-xl border border-border bg-card shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <h4 className="text-xs font-bold text-foreground uppercase tracking-wider font-mono">
                  Concept Review Queue
                </h4>
              </div>
              <span className="text-[10px] font-mono text-muted-foreground">
                {totalDoubts + totalRevision} items
              </span>
            </div>

            {papersNeedingAttention.length > 0 ? (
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
                  All caught up!
                </p>
                <p className="text-[11px] text-muted-foreground">
                  No pending doubts or revision markers across your exam papers.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
