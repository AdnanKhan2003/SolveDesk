"use client";

import React from "react";
import { ExportMenu } from "@/components/hierarchy/export-menu";
import { HierarchyHeader } from "@/components/hierarchy/hierarchy-header";
import type { NodeLevel } from "@/lib/api-types";

interface PageShellProps {
  level?: NodeLevel;
  id?: string;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  wide?: boolean;
  children: React.ReactNode;
}

export function PageShell({ level, id, title, subtitle, actions, wide, children }: PageShellProps) {
  return (
    <div className="flex flex-col h-full bg-background overflow-hidden">
      <HierarchyHeader level={level} id={id}>
        {level && id && level !== "lesson" && <ExportMenu scope={level} scopeId={id} />}
      </HierarchyHeader>
      <div className={`flex-1 overflow-auto p-3.5 sm:p-6 w-full mx-auto space-y-6 ${wide ? "max-w-6xl" : "max-w-4xl"}`}>
        {(title || actions) && (
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div className="min-w-0">
              {title && <h1 className="text-lg sm:text-xl font-bold text-foreground tracking-tight truncate">{title}</h1>}
              {subtitle && <p className="text-xs text-muted-foreground mt-0.5">{subtitle}</p>}
            </div>
            {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
