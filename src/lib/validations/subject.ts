import { z } from "zod";

export const createSubjectSchema = z.strictObject({
  courseId: z
    .string()
    .trim()
    .min(1, "Course ID is required")
    .max(100),
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters")
    .max(160, "Subject name is too long (max 160 characters)"),
  code: z
    .string()
    .trim()
    .max(40, "Subject code cannot exceed 40 characters")
    .optional()
    .default(""),
});

export const updateSubjectSchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(2, "Subject name must be at least 2 characters")
    .max(160)
    .optional(),
  code: z.string().trim().max(40).optional(),
  notesMarkdown: z
    .string()
    .max(100000, "Subject notes exceed 100k character limit")
    .optional(),
  lmrMarkdown: z
    .string()
    .max(50000, "Last minute notes exceed 50k character limit")
    .optional(),
});

export const subjectQuerySchema = z.strictObject({
  courseId: z.string().trim().max(100).optional(),
});

export const subjectIdParamSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1, "Subject ID cannot be empty")
    .max(100, "Subject ID is too long")
    .regex(/^[a-zA-Z0-9_-]+$/, "Subject ID contains invalid characters"),
});

export const createSubjectNoteSchema = z.strictObject({
  unitName: z
    .string()
    .trim()
    .min(1, "Unit name is required")
    .max(160, "Unit name is too long")
    .optional()
    .default("General"),
  title: z
    .string()
    .trim()
    .min(1, "Sub-topic title is required")
    .max(160, "Title is too long (max 160 characters)"),
  contentMarkdown: z
    .string()
    .max(100000, "Topic notes exceed 100k character limit")
    .optional()
    .default(""),
});

export const updateSubjectNoteSchema = z.strictObject({
  unitName: z.string().trim().min(1).max(160).optional(),
  title: z.string().trim().min(1).max(160).optional(),
  contentMarkdown: z.string().max(100000).optional(),
});

export const subjectNoteParamSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/),
  noteId: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-zA-Z0-9_-]+$/),
});

export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
export type CreateSubjectNoteInput = z.infer<typeof createSubjectNoteSchema>;
export type UpdateSubjectNoteInput = z.infer<typeof updateSubjectNoteSchema>;
