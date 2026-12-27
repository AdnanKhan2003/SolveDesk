import type { LinkScope, ResourceKind } from "@/lib/api-types";

const CLOSENESS: Record<LinkScope, number> = { lesson: 0, unit: 1, subject: 2, semester: 3 };
const KIND_ORDER: Record<ResourceKind, number> = { pyq: 0, syllabus: 1, textbook: 2, other: 3 };

interface LinkedResource {
  id: string;
  kind: ResourceKind;
  title: string;
  link: { scope: LinkScope };
}

// a PDF reachable through several links is kept once, through its closest link
export function closestFirst<T extends LinkedResource>(rows: T[]): T[] {
  const sorted = [...rows].sort(
    (a, b) =>
      CLOSENESS[a.link.scope] - CLOSENESS[b.link.scope] ||
      KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
      a.title.localeCompare(b.title)
  );
  const seen = new Set<string>();
  return sorted.filter((r) => !seen.has(r.id) && seen.add(r.id));
}
