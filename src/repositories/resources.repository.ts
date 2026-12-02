import { asc, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { resources } from "@/db/schema";

export type ResourceRow = typeof resources.$inferSelect;

export const resourcesRepo = {
  async findById(id: string): Promise<ResourceRow | null> {
    const [row] = await db.select().from(resources).where(eq(resources.id, id)).limit(1);
    return row ?? null;
  },

  async listBySubject(subjectId: string): Promise<ResourceRow[]> {
    return db
      .select()
      .from(resources)
      .where(eq(resources.subjectId, subjectId))
      .orderBy(asc(resources.kind), desc(resources.examYear), asc(resources.title));
  },

  async insert(values: typeof resources.$inferInsert): Promise<ResourceRow> {
    const [row] = await db.insert(resources).values(values).returning();
    return row;
  },

  async update(id: string, values: Partial<typeof resources.$inferInsert>): Promise<ResourceRow | null> {
    const [row] = await db
      .update(resources)
      .set({ ...values, updatedAt: new Date() })
      .where(eq(resources.id, id))
      .returning();
    return row ?? null;
  },

  async delete(id: string): Promise<void> {
    await db.delete(resources).where(eq(resources.id, id));
  },
};
