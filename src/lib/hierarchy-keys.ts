import type { NodeLevel } from "@/lib/api-types";

export const HIERARCHY_ROOT = "hierarchy";

export const hierarchyKeys = {
  courses: [HIERARCHY_ROOT, "courses"],
  item: (level: string, id: string) => [HIERARCHY_ROOT, level, id],
  children: (level: string, parentId: string) => [HIERARCHY_ROOT, level, "children", parentId],
  path: (level: NodeLevel, id: string) => [HIERARCHY_ROOT, "path", level, id],
  progress: [HIERARCHY_ROOT, "progress"],
  revisionQueue: [HIERARCHY_ROOT, "revision-queue"],
  note: (scope: string, id: string, kind: string) => [HIERARCHY_ROOT, "note", scope, id, kind],
  formulas: (scope: string, id: string) => [HIERARCHY_ROOT, "formulas", scope, id],
};
