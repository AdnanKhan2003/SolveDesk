export type HierarchySlugLevel = "course" | "year" | "semester" | "subject" | "unit" | "lesson";

export const ROOT_ROUTE_PARENT = "root";

export function slugifyHierarchyLabel(label: string): string {
  const slug = label
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160)
    .replace(/-+$/g, "");

  return slug || "item";
}

export function availableHierarchySlug(label: string, taken: ReadonlySet<string>): string {
  const base = slugifyHierarchyLabel(label);
  if (!taken.has(base)) return base;

  for (let suffix = 2; ; suffix += 1) {
    const tail = `-${suffix}`;
    const candidate = `${base.slice(0, 180 - tail.length).replace(/-+$/g, "")}${tail}`;
    if (!taken.has(candidate)) return candidate;
  }
}
