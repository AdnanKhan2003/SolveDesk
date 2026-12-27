import type { PathSegment } from "@/lib/api-types";

export type HierarchyRouteSegment = Pick<PathSegment, "level" | "slug">;

export function hierarchyHref(path: readonly HierarchyRouteSegment[]): string {
  if (!path.length || path[0].level !== "course") return "/courses";

  const parts = ["courses", path[0].slug];
  for (const segment of path.slice(1)) {
    if (segment.level === "year") parts.push("years", segment.slug);
    else if (segment.level === "semester") parts.push("semesters", segment.slug);
    else if (segment.level === "subject") parts.push("subjects", segment.slug);
    else if (segment.level === "unit") parts.push("units", segment.slug);
    else parts.push("lessons", segment.slug);
  }
  return `/${parts.join("/")}`;
}

export interface HierarchySlugPath {
  course: string;
  year?: string | null;
  semester?: string | null;
  subject?: string | null;
  unit?: string | null;
  lesson?: string | null;
}

export function hierarchyHrefFromSlugs(path: HierarchySlugPath): string {
  const segments: HierarchyRouteSegment[] = [{ level: "course", slug: path.course }];
  if (path.year) segments.push({ level: "year", slug: path.year });
  if (path.semester) segments.push({ level: "semester", slug: path.semester });
  if (path.subject) segments.push({ level: "subject", slug: path.subject });
  if (path.unit) segments.push({ level: "unit", slug: path.unit });
  if (path.lesson) segments.push({ level: "lesson", slug: path.lesson });
  return hierarchyHref(segments);
}
