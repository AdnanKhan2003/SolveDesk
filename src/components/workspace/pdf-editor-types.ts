// shared by the viewer, its page overlay and the pdf-lib export; the document shape lives with its zod schema
export type {
  HighlightAnnotation,
  PdfAnnotationDocument,
  PdfAnnotationItem,
  PenAnnotation,
  TextAnnotation,
} from "@/lib/validations/annotations";
export { MAX_ANNOTATION_ITEMS, MAX_ANNOTATION_TEXT, MAX_STROKE_POINTS } from "@/lib/validations/annotations";

export type PdfTool = "cursor" | "highlight" | "draw" | "eraser" | "text" | "snip";

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface NormalizedRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// annotation sizes (stroke width, font size) are in px at a 612px-wide page and scale with the page
export const BASE_PAGE_WIDTH = 612;

export const newAnnotationId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 12)}`;

export const HIGHLIGHT_COLORS = [
  { name: "Yellow", value: "#FDE047" },
  { name: "Green", value: "#86EFAC" },
  { name: "Blue", value: "#7DD3FC" },
  { name: "Pink", value: "#F9A8D4" },
  { name: "Red", value: "#F87171" },
] as const;

export const DRAW_COLORS = [
  "#111111", "#52525B", "#71717A", "#A1A1AA", "#D4D4D8", "#FFFFFF",
  "#BE185D", "#EF4444", "#F97316", "#F59E0B", "#EAB308", "#FDE047",
  "#84CC16", "#22C55E", "#059669", "#06B6D4", "#2563EB", "#4338CA",
  "#7C3AED", "#6B21A8", "#FDE2D2", "#C4A484", "#8B5A2B", "#5C3A21",
  "#F472B6", "#FDBA74", "#FEF08A", "#86EFAC", "#7DD3FC", "#C4B5FD",
] as const;

export const LIGHT_DRAW_COLORS: ReadonlySet<string> = new Set(["#FFFFFF", "#FDE047", "#FEF08A", "#FDE2D2", "#D4D4D8"]);

export const TEXT_COLORS = ["#111111", "#EF4444", "#2563EB", "#059669", "#7C3AED", "#D97706"] as const;
