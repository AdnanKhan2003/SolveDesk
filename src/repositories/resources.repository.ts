import { and, asc, desc, eq, getTableColumns, inArray, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { lessons, resourceLinks, resources, semesters, subjects, units } from "@/db/schema";
import type { ResourceLink } from "@/lib/api-types";
import type { LinkScope, ResourceLinkInput } from "@/lib/validations/hierarchy";

// the annotations document can be megabytes, so it is only read and written through its own methods
const { annotations, ...columns } = getTableColumns(resources);

export type ResourceRow = Omit<typeof resources.$inferSelect, "annotations">;
export type ResourceWithLinks = ResourceRow & { links: ResourceLink[] };
export type ResourceHome = { scope: "subject" | "semester"; id: string };
type LinkRow = typeof resourceLinks.$inferSelect;
type AnnotationsDoc = NonNullable<(typeof resources.$inferSelect)["annotations"]>;
type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const SCOPE_COLUMNS = {
  semester: "semesterId",
  subject: "subjectId",
  unit: "unitId",
  lesson: "lessonId",
} as const satisfies Record<LinkScope, keyof LinkRow>;
const SCOPES = Object.keys(SCOPE_COLUMNS) as LinkScope[];

function toLink(row: LinkRow): ResourceLink {
  // resource_links_one_target guarantees exactly one target
  const scope = SCOPES.find((s) => row[SCOPE_COLUMNS[s]] !== null) as LinkScope;
  return {
    id: row.id,
    resourceId: row.resourceId,
    scope,
    scopeId: row[SCOPE_COLUMNS[scope]] as string,
    startPage: row.startPage,
    endPage: row.endPage,
  };
}

async function insertLinks(tx: Tx, resource: { id: string; userId: string }, links: ResourceLinkInput[]) {
  if (links.length === 0) return;
  await tx.insert(resourceLinks).values(
    links.map((link) => ({
      id: crypto.randomUUID(),
      userId: resource.userId,
      resourceId: resource.id,
      [SCOPE_COLUMNS[link.scope]]: link.scopeId,
      startPage: link.startPage ?? null,
      endPage: link.endPage ?? null,
    }))
  );
}

async function withLinks(rows: ResourceRow[]): Promise<ResourceWithLinks[]> {
  if (rows.length === 0) return [];
  const linkRows = await db
    .select()
    .from(resourceLinks)
    .where(inArray(resourceLinks.resourceId, rows.map((r) => r.id)))
    .orderBy(asc(resourceLinks.startPage), asc(resourceLinks.id));
  const byResource = new Map<string, ResourceLink[]>(rows.map((r) => [r.id, []]));
  for (const row of linkRows) byResource.get(row.resourceId)?.push(toLink(row));
  return rows.map((r) => ({ ...r, links: byResource.get(r.id) ?? [] }));
}

export const resourcesRepo = {
  async findById(id: string): Promise<ResourceRow | null> {
    const [row] = await db.select(columns).from(resources).where(eq(resources.id, id)).limit(1);
    return row ?? null;
  },

  async findWithLinks(id: string): Promise<ResourceWithLinks | null> {
    const row = await resourcesRepo.findById(id);
    return row && (await withLinks([row]))[0];
  },

  async listByHome(home: ResourceHome): Promise<ResourceWithLinks[]> {
    const rows = await db
      .select(columns)
      .from(resources)
      .where(eq(resources[SCOPE_COLUMNS[home.scope]], home.id))
      .orderBy(asc(resources.kind), desc(resources.examYear), asc(resources.title));
    return withLinks(rows);
  },

  // one row per matching link, so a PDF linked at several levels comes back several times
  async listForLesson(lesson: { id: string; unitId: string | null; subjectId: string; semesterId: string }) {
    const rows = await db
      .select({
        resource: columns,
        link: resourceLinks,
        label: sql<string>`coalesce(${lessons.title}, ${units.title}, ${subjects.name}, ${semesters.label})`,
      })
      .from(resourceLinks)
      .innerJoin(resources, eq(resources.id, resourceLinks.resourceId))
      .leftJoin(lessons, eq(lessons.id, resourceLinks.lessonId))
      .leftJoin(units, eq(units.id, resourceLinks.unitId))
      .leftJoin(subjects, eq(subjects.id, resourceLinks.subjectId))
      .leftJoin(semesters, eq(semesters.id, resourceLinks.semesterId))
      .where(
        and(
          eq(resources.hasFile, true),
          or(
            eq(resourceLinks.lessonId, lesson.id),
            lesson.unitId ? eq(resourceLinks.unitId, lesson.unitId) : undefined,
            eq(resourceLinks.subjectId, lesson.subjectId),
            eq(resourceLinks.semesterId, lesson.semesterId)
          )
        )
      )
      .orderBy(desc(resources.examYear), asc(resources.id));
    return rows.map((r) => ({ ...r.resource, link: { ...toLink(r.link), label: r.label } }));
  },

  // every place a PDF with this home may be linked to, as "scope:id"
  async allowedTargets(home: ResourceHome): Promise<Set<string>> {
    const inHome = home.scope === "subject" ? eq(subjects.id, home.id) : eq(subjects.semesterId, home.id);
    const subjectRows = await db.select({ id: subjects.id }).from(subjects).where(inHome);
    const unitRows = await db
      .select({ id: units.id })
      .from(units)
      .innerJoin(subjects, eq(subjects.id, units.subjectId))
      .where(inHome);
    const lessonRows = await db
      .select({ id: lessons.id })
      .from(lessons)
      .innerJoin(subjects, eq(subjects.id, lessons.subjectId))
      .where(inHome);
    return new Set([
      `${home.scope}:${home.id}`,
      ...subjectRows.map((r) => `subject:${r.id}`),
      ...unitRows.map((r) => `unit:${r.id}`),
      ...lessonRows.map((r) => `lesson:${r.id}`),
    ]);
  },

  async insert(values: typeof resources.$inferInsert, links: ResourceLinkInput[]): Promise<void> {
    await db.transaction(async (tx) => {
      await tx.insert(resources).values(values);
      await insertLinks(tx, values, links);
    });
  },

  async replaceLinks(resource: { id: string; userId: string }, links: ResourceLinkInput[]): Promise<void> {
    await db.transaction(async (tx) => {
      // without the lock, two replacements at once would leave both sets of links
      await tx.select({ id: resources.id }).from(resources).where(eq(resources.id, resource.id)).for("update");
      await tx.delete(resourceLinks).where(eq(resourceLinks.resourceId, resource.id));
      await insertLinks(tx, resource, links);
    });
  },

  async update(id: string, values: Partial<typeof resources.$inferInsert>): Promise<void> {
    await db
      .update(resources)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(resources.id, id));
  },

  // annotations and page numbers belong to the old file, so replacing one clears them
  async markFileUploaded(id: string): Promise<void> {
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ hasFile: resources.hasFile })
        .from(resources)
        .where(eq(resources.id, id))
        .for("update");
      if (!current) return;
      const now = new Date();
      await tx
        .update(resources)
        .set({
          hasFile: true,
          fileVersion: sql`${resources.fileVersion} + 1`,
          updatedAt: now,
          ...(current.hasFile ? { annotations: null, pageCount: null } : {}),
        })
        .where(eq(resources.id, id));
      if (current.hasFile) {
        await tx
          .update(resourceLinks)
          .set({ startPage: null, endPage: null, updatedAt: now })
          .where(eq(resourceLinks.resourceId, id));
      }
    });
  },

  async findAnnotations(id: string): Promise<AnnotationsDoc | null> {
    const [row] = await db.select({ annotations }).from(resources).where(eq(resources.id, id)).limit(1);
    return row?.annotations ?? null;
  },

  // false when the file has been replaced; the version check is part of the UPDATE so an upload can't slip in between
  async saveAnnotations(id: string, doc: AnnotationsDoc, fileVersion: number): Promise<boolean> {
    const saved = await db
      .update(resources)
      .set({ annotations: doc })
      .where(and(eq(resources.id, id), eq(resources.fileVersion, fileVersion)))
      .returning({ id: resources.id });
    return saved.length > 0;
  },

  async delete(id: string): Promise<void> {
    await db.delete(resources).where(eq(resources.id, id));
  },
};
