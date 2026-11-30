import { db } from "@/db";
import { papers as papersTable, user as userTable } from "@/db/schema";
import { desc, eq, sql } from "drizzle-orm";

export interface PaperWithUserRow {
  paper: typeof papersTable.$inferSelect;
  userName: string | null;
  userEmail: string | null;
}

export interface InsertPaperData {
  id: string;
  userId?: string | null;
  title: string;
  examYear: string;
  subject: string;
  totalQuestions: number;
  pdfUrl?: string | null;
}

export interface PaperQueryCriteria {
  userId?: string;
  studentId?: string;
}

export const papersRepository = {
  async countByUserId(userId: string): Promise<number> {
    const result = await db
      .select({ count: sql<number>`count(*)` })
      .from(papersTable)
      .where(eq(papersTable.userId, userId));

    return Number(result[0]?.count || 0);
  },

  async findPapers(criteria?: PaperQueryCriteria): Promise<PaperWithUserRow[]> {
    let query = db
      .select({
        paper: papersTable,
        userName: userTable.name,
        userEmail: userTable.email,
      })
      .from(papersTable)
      .leftJoin(userTable, eq(papersTable.userId, userTable.id))
      .orderBy(desc(papersTable.createdAt));

    if (criteria?.studentId) {
      query = query.where(eq(papersTable.userId, criteria.studentId)) as any;
    } else if (criteria?.userId) {
      query = query.where(eq(papersTable.userId, criteria.userId)) as any;
    }

    return query;
  },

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

  async create(data: InsertPaperData): Promise<void> {
    await db.insert(papersTable).values({
      id: data.id,
      userId: data.userId || null,
      title: data.title,
      examYear: data.examYear,
      subject: data.subject,
      totalQuestions: data.totalQuestions,
      pdfUrl: data.pdfUrl || null,
    });
  },

  async insertIfNotExist(data: InsertPaperData): Promise<void> {
    await db
      .insert(papersTable)
      .values({
        id: data.id,
        userId: data.userId || null,
        title: data.title,
        examYear: data.examYear,
        subject: data.subject,
        totalQuestions: data.totalQuestions,
        pdfUrl: data.pdfUrl || null,
      })
      .onConflictDoNothing();
  },

  async deleteById(paperId: string): Promise<boolean> {
    const result = await db
      .delete(papersTable)
      .where(eq(papersTable.id, paperId))
      .returning({ id: papersTable.id });

    return result.length > 0;
  },
};
