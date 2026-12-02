import { z } from "zod";

export const questionStatusEnum = z.enum([
  "unattempted",
  "solved",
  "doubt",
  "revision",
]);

export const updateQuestionStatusSchema = z.strictObject({
  questionId: z
    .string()
    .trim()
    .min(1, "Question ID cannot be empty")
    .max(100, "Question ID is too long"),
  status: questionStatusEnum,
});

export const questionsQuerySchema = z.strictObject({
  paperId: z
    .string()
    .trim()
    .min(1, "paperId cannot be empty")
    .max(100, "paperId is too long")
    .regex(/^[a-zA-Z0-9_-]+$/, "paperId contains invalid characters"),
});

export const createQuestionSchema = z.strictObject({
  paperId: z.string().trim().min(1, "Paper ID is required").max(100),
  questionNumber: z
    .string()
    .trim()
    .min(1, "Question number cannot be empty (e.g. Q1)")
    .max(30)
    .refine((value) => !/^Q[0-9]{9,}$/.test(value), "Question number is too large (max 8 digits)")
    .optional(),
  pageNumber: z
    .int()
    .min(1, "Page number must be at least 1")
    .max(5000),
  status: questionStatusEnum.default("unattempted"),
  promptText: z.string().trim().max(10_000).optional(),
  snipImage: z
    .string()
    .max(7_000_000, "Snipped image is too large")
    .regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "Snipped image must be a base64 PNG data URL")
    .optional(),
  snipCoords: z
    .strictObject({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      width: z.number().min(0).max(1),
      height: z.number().min(0).max(1),
    })
    .optional(),
});

export const questionIdParamSchema = z.strictObject({
  id: z
    .string()
    .trim()
    .min(1, "Question ID cannot be empty")
    .max(100, "Question ID is too long")
    .regex(/^[a-zA-Z0-9_-]+$/, "Question ID contains invalid characters"),
});

export type QuestionStatus = z.infer<typeof questionStatusEnum>;
export type UpdateQuestionStatusInput = z.infer<typeof updateQuestionStatusSchema>;
export type QuestionsQueryParams = z.infer<typeof questionsQuerySchema>;
export type CreateQuestionInput = z.infer<typeof createQuestionSchema>;
