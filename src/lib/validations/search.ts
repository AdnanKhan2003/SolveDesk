import { z } from "zod";

export const searchQuerySchema = z.strictObject({
  q: z.string().trim().min(2, "Type at least 2 characters").max(100),
});

export const revisionQueueQuerySchema = z.strictObject({});
