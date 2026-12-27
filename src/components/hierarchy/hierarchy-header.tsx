"use client";

import React from "react";
import { PageHeader, type BreadcrumbSegment } from "@/components/common/page-header";
import { usePath } from "@/hooks/use-hierarchy";
import { hierarchyHref } from "@/lib/hierarchy-routes";
import type { NodeLevel } from "@/lib/api-types";

interface HierarchyHeaderProps {
  level?: NodeLevel;
  id?: string;
  badge?: string;
  children?: React.ReactNode;
}

export function HierarchyHeader({ level, id, badge, children }: HierarchyHeaderProps) {
  const { data: path = [] } = usePath(level ?? "course", id ?? "");

  const crumbs: BreadcrumbSegment[] = [{ label: "Courses", href: "/courses" }];
  if (level && id) {
    path.forEach((segment, index) => {
      const isLast = index === path.length - 1;
      crumbs.push({
        label: segment.label,
        href: isLast || segment.level === "unit" ? undefined : hierarchyHref(path.slice(0, index + 1)),
      });
    });
  } else {
    crumbs[0] = { label: "Courses" };
  }

  return (
    <PageHeader title={crumbs} badge={badge}>
      {children}
    </PageHeader>
  );
}
