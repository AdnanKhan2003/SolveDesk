export type PdfTool =
  | "cursor"
  | "highlight"
  | "draw"
  | "eraser"
  | "text"
  | "snip";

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

export interface PenAnnotation {
  id: string;
  type: "pen";
  pageNumber: number;
  color: string;
  thickness: number; // px at 100% scale (width ~612px)
  points: NormalizedPoint[];
}

export interface HighlightAnnotation {
  id: string;
  type: "highlight";
  mode: "freehand" | "text";
  pageNumber: number;
  color: string;
  thickness: number;
  points?: NormalizedPoint[];
  rects?: NormalizedRect[];
}

export interface TextAnnotation {
  id: string;
  type: "text";
  pageNumber: number;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  text: string;
  color: string;
  fontSize: number; // px at 100% scale (width ~612px)
}

export type PdfAnnotationItem =
  | PenAnnotation
  | HighlightAnnotation
  | TextAnnotation;

export interface PdfAnnotationDocument {
  version: 1;
  pageRotations: Record<string, number>;
  items: PdfAnnotationItem[];
}

export const EMPTY_PDF_ANNOTATIONS: PdfAnnotationDocument = {
  version: 1,
  pageRotations: {},
  items: [],
};

// Edge-exact Highlighter Palette (5 colors from screenshot)
export const HIGHLIGHT_COLORS = [
  { name: "Yellow", value: "#FDE047" },
  { name: "Green", value: "#86EFAC" },
  { name: "Blue", value: "#7DD3FC" },
  { name: "Pink", value: "#F9A8D4" },
  { name: "Red", value: "#F87171" },
] as const;

// Edge-exact Draw / Pen Palette (5 rows x 6 columns = 30 colors from screenshot)
export const DRAW_COLORS = [
  // Row 1: Monochrome
  "#111111",
  "#52525B",
  "#71717A",
  "#A1A1AA",
  "#D4D4D8",
  "#FFFFFF",
  // Row 2: Warm
  "#BE185D",
  "#EF4444",
  "#F97316",
  "#F59E0B",
  "#EAB308",
  "#FDE047",
  // Row 3: Greens & Blues
  "#84CC16",
  "#22C55E",
  "#059669",
  "#06B6D4",
  "#2563EB",
  "#4338CA",
  // Row 4: Purples & Earth
  "#7C3AED",
  "#6B21A8",
  "#FDE2D2",
  "#C4A484",
  "#8B5A2B",
  "#5C3A21",
  // Row 5: Pastels
  "#F472B6",
  "#FDBA74",
  "#FEF08A",
  "#86EFAC",
  "#7DD3FC",
  "#C4B5FD",
] as const;

export const TEXT_COLORS = [
  "#111111",
  "#EF4444",
  "#2563EB",
  "#059669",
  "#7C3AED",
  "#D97706",
] as const;
