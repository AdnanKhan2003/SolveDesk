import { db } from "@/db";
import { papers as papersTable, user as userTable } from "@/db/schema";
import type { PdfAnnotationDocument } from "@/components/workspace/pdf-editor-types";
import { and, desc, eq, sql } from "drizzle-orm";

export interface PaperWithUserRow {
  paper: typeof papersTable.$inferSelect;
  userName: string | null;
  userEmail: string | null;
}

export interface InsertPaperData {
  id: string;
  userId?: string | null;
  subjectId?: string | null;
  title: string;
  examYear: string;
  subject: string;
  totalQuestions?: number;
  pdfUrl?: string | null;
}

export interface PaperQueryCriteria {
  userId?: string;
  studentId?: string;
  subjectId?: string;
}

/**
 * Repository layer for paper database operations
 */
export const papersRepository = {
  /**
   * Counts how many papers belong to a specific user
   */
  async countByUserId(userId: string): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(papersTable)
      .where(eq(papersTable.userId, userId));

    return Number(result[0]?.count || 0);
  },

  /**
   * Queries papers joined with user info
   */
  async findPapers(criteria?: PaperQueryCriteria): Promise<PaperWithUserRow[]> {
    const conditions = [];
    if (criteria?.studentId) {
      conditions.push(eq(papersTable.userId, criteria.studentId));
    } else if (criteria?.userId) {
      conditions.push(eq(papersTable.userId, criteria.userId));
    }
    if (criteria?.subjectId) {
      conditions.push(eq(papersTable.subjectId, criteria.subjectId));
    }

    return db
      .select({
        paper: papersTable,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(papersTable.createdAt));
  },

  /**
   * Retrieves a single paper by its primary ID along with owner details
   */
  async findById(paperId: string): Promise<PaperWithUserRow | null> {
    const rows = await db
      .select({
        paper: papersTable,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .where(eq(papersTable.id, paperId))
      .limit(1);

    return rows && rows.length > 0 ? rows[0] : null;
  },

  /**
   * Inserts a new paper row
   */
  async create(data: InsertPaperData): Promise<void> {
    await db.insert(papersTable).values({
      id: data.id,
      userId: data.userId || null,
      subjectId: data.subjectId || null,
      title: data.title,
      examYear: data.examYear,
      subject: data.subject,
      totalQuestions: data.totalQuestions ?? 0,
      pdfUrl: data.pdfUrl || null,
    });
  },

  /**
   * Inserts a paper if it doesn't already exist (id conflict ignored)
   */
  async insertIfNotExist(data: InsertPaperData): Promise<void> {
    await db
      .insert(papersTable)
      .values({
        id: data.id,
        userId: data.userId || null,
        title: data.title,
        examYear: data.examYear,
        subject: data.subject,
        totalQuestions: data.totalQuestions ?? 0,
        pdfUrl: data.pdfUrl || null,
      })
      .onConflictDoNothing();
  },

  /**
   * Updates a paper's metadata
   */
  async update(
    paperId: string,
    data: Partial<{
      title: string;
      examYear: string;
      subject: string;
      totalQuestions: number;
      subjectId: string | null;
      pdfUrl: string | null;
    }>
  ): Promise<typeof papersTable.$inferSelect | null> {
    const [row] = await db
      .update(papersTable)
      .set({ ...data, updatedAt: new Date() })
      .where(eq(papersTable.id, paperId))
      .returning();

    return row ?? null;
  },

  /**
   * Updates a paper's pdfUrl
   */
  async updatePdfUrl(paperId: string, pdfUrl: string): Promise<boolean> {
    const result = await db
      .update(papersTable)
      .set({ pdfUrl, updatedAt: new Date() })
      .where(eq(papersTable.id, paperId))
      .returning({ id: papersTable.id });

    return result.length > 0;
  },

  /**
   * Updates a paper's persisted PDF annotations
   */
  async updateAnnotations(
    paperId: string,
    pdfAnnotations: PdfAnnotationDocument
  ): Promise<boolean> {
    const result = await db
      .update(papersTable)
      .set({ pdfAnnotations, updatedAt: new Date() })
      .where(eq(papersTable.id, paperId))
      .returning({ id: papersTable.id });

    return result.length > 0;
  },

  /**
   * Deletes a paper by primary ID
   */
  async deleteById(paperId: string): Promise<boolean> {
    const result = await db
      .delete(papersTable)
      .where(eq(papersTable.id, paperId))
      .returning({ id: papersTable.id });

    return result.length > 0;
  },
};
