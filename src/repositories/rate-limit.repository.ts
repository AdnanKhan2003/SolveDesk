import { sql } from "drizzle-orm";
import { db } from "@/db";
import { rateLimits } from "@/db/schema";

export const rateLimitRepository = {
  /**
   * Counts one hit for `key` in a fixed window, atomically (a single upsert, so
   * concurrent requests on any instance cannot both slip under the limit).
   * When the stored window has expired, the counter restarts at 1.
   * In ON CONFLICT ... SET, every right-hand side reads the row's OLD values.
   */
  async hit(
    key: string,
    windowSeconds: number
  ): Promise<{ count: number; windowStart: Date }> {
    const expired = sql`${rateLimits.windowStart} <= now() - make_interval(secs => ${windowSeconds})`;

    const [row] = await db
      .insert(rateLimits)
      .values({ key, count: 1, windowStart: sql`now()` })
      .onConflictDoUpdate({
        target: rateLimits.key,
        set: {
          count: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimits.count} + 1 END`,
          windowStart: sql`CASE WHEN ${expired} THEN now() ELSE ${rateLimits.windowStart} END`,
        },
      })
      .returning({ count: rateLimits.count, windowStart: rateLimits.windowStart });

    return row;
  },
};
