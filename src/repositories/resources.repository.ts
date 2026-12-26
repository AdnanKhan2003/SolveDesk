import { asc, desc, eq, getTableColumns } from "drizzle-orm";
import { db } from "@/db";
import { resources } from "@/db/schema";

// the annotations document can be megabytes, so it is only read and written through its own methods
const { annotations, ...columns } = getTableColumns(resources);

export type ResourceRow = Omit<typeof resources.$inferSelect, "annotations">;
type AnnotationsDoc = NonNullable<(typeof resources.$inferSelect)["annotations"]>;

export const resourcesRepo = {
  async findById(id: string): Promise<ResourceRow | null> {
    const [row] = await db.select(columns).from(resources).where(eq(resources.id, id)).limit(1);
    return row ?? null;
  },

  async listBySubject(subjectId: string): Promise<ResourceRow[]> {
    return db
      .select(columns)
      .from(resources)
      .where(eq(resources.subjectId, subjectId))
      .orderBy(asc(resources.kind), desc(resources.examYear), asc(resources.title));
  },

  async insert(values: typeof resources.$inferInsert): Promise<ResourceRow> {
    const [row] = await db.insert(resources).values(values).returning(columns);
    return row;
  },

  async update(id: string, values: Partial<typeof resources.$inferInsert>): Promise<ResourceRow | null> {
    const [row] = await db
      .update(resources)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(resources.id, id))
      .returning(columns);
    return row ?? null;
  },

  async findAnnotations(id: string): Promise<AnnotationsDoc | null> {
    const [row] = await db.select({ annotations }).from(resources).where(eq(resources.id, id)).limit(1);
    return row?.annotations ?? null;
  },

  async saveAnnotations(id: string, doc: AnnotationsDoc): Promise<void> {
    await db.update(resources).set({ annotations: doc, updatedAt: new Date() }).where(eq(resources.id, id));
  },

  async delete(id: string): Promise<void> {
    await db.delete(resources).where(eq(resources.id, id));
  },
};
