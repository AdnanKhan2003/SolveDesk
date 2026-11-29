import { db } from "@/db";
import { user as userTable } from "@/db/schema";
import { eq } from "drizzle-orm";

export type UserRow = typeof userTable.$inferSelect;

export interface UpdateUserProfileData {
  name?: string;
  targetExam?: string;
  targetScore?: string;
}

/**
 * Repository layer for user database operations
 */
export const userRepository = {
  /**
   * Retrieves a user by their primary ID
   */
  async findById(userId: string): Promise<UserRow | null> {
    const rows = await db
      .select()
      .from(userTable)
      .where(eq(userTable.id, userId))
      .limit(1);

    return rows && rows.length > 0 ? rows[0] : null;
  },

  /**
   * Updates user profile fields (name, targetExam, targetScore)
   */
  async updateProfile(
    userId: string,
    data: UpdateUserProfileData
  ): Promise<UserRow | null> {
    const updatePayload: Record<string, any> = {
      updatedAt: new Date(),
    };

    if (data.name !== undefined) updatePayload.name = data.name;
    if (data.targetExam !== undefined) updatePayload.targetExam = data.targetExam;
    if (data.targetScore !== undefined) updatePayload.targetScore = data.targetScore;

    const result = await db
      .update(userTable)
      .set(updatePayload)
      .where(eq(userTable.id, userId))
      .returning();

    return result && result.length > 0 ? result[0] : null;
  },
};
