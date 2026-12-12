import { z } from "zod";

export const createCourseSchema = z.strictObject({
  title: z
    .string()
    .trim()
    .min(2, "Course or exam title must be at least 2 characters")
    .max(160, "Title is too long (max 160 characters)"),
  category: z.enum(["course", "exam"]).default("exam"),
  description: z
    .string()
    .trim()
    .max(500, "Description cannot exceed 500 characters")
    .optional()
    .default(""),
});

export const updateCourseSchema = createCourseSchema.partial();

export const courseIdParamSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1, "Course ID cannot be empty")
    .max(100, "Course ID is too long")
    .regex(/^[a-zA-Z0-9_-]+$/, "Course ID contains invalid characters"),
});

export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
