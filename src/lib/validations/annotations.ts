import { z } from "zod";

// annotations are stored as one jsonb document per resource, so every array and string is capped
export const MAX_ANNOTATION_ITEMS = 5000;
export const MAX_STROKE_POINTS = 5000;
export const MAX_HIGHLIGHT_RECTS = 1000;
export const MAX_ANNOTATION_TEXT = 2000;
export const MAX_ANNOTATIONS_BODY_BYTES = 4 * 1024 * 1024;

const unit = z.number().finite().min(0).max(1);
const pageNumber = z.number().int().min(1).max(10000);
const itemId = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-zA-Z0-9_-]+$/, "Invalid annotation id");
const color = z
  .string()
  .max(32)
  .regex(
    /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\))$/,
    "Invalid colour"
  );

const point = z.strictObject({ x: unit, y: unit });
const rect = z.strictObject({ x: unit, y: unit, width: unit, height: unit });

const penSchema = z.strictObject({
  id: itemId,
  type: z.literal("pen"),
  pageNumber,
  color,
  thickness: z.number().finite().min(0.5).max(80),
  points: z.array(point).min(1).max(MAX_STROKE_POINTS),
});

const highlightSchema = z.strictObject({
  id: itemId,
  type: z.literal("highlight"),
  mode: z.enum(["freehand", "text"]),
  pageNumber,
  color,
  thickness: z.number().finite().min(1).max(100),
  points: z.array(point).max(MAX_STROKE_POINTS).optional(),
  rects: z.array(rect).max(MAX_HIGHLIGHT_RECTS).optional(),
});

const textSchema = z.strictObject({
  id: itemId,
  type: z.literal("text"),
  pageNumber,
  x: unit,
  y: unit,
  text: z.string().max(MAX_ANNOTATION_TEXT),
  color,
  fontSize: z.number().finite().min(6).max(96),
});

export const pdfAnnotationsSchema = z.strictObject({
  version: z.literal(1),
  items: z.array(z.discriminatedUnion("type", [penSchema, highlightSchema, textSchema])).max(MAX_ANNOTATION_ITEMS),
});

// fileVersion is the file the annotations were drawn on, so they can't be saved onto its replacement
export const annotationsSaveSchema = z.strictObject({
  fileVersion: z.int().min(0),
  document: pdfAnnotationsSchema,
});

export type PdfAnnotationDocument = z.infer<typeof pdfAnnotationsSchema>;
export type PdfAnnotationItem = PdfAnnotationDocument["items"][number];
export type PenAnnotation = Extract<PdfAnnotationItem, { type: "pen" }>;
export type HighlightAnnotation = Extract<PdfAnnotationItem, { type: "highlight" }>;
export type TextAnnotation = Extract<PdfAnnotationItem, { type: "text" }>;
